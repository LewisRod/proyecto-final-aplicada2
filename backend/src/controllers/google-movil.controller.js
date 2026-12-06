// Inicio de sesión con Google por navegador, para la app móvil en Expo Go
// (donde el inicio nativo de Google no funciona).
//
// 1. La app abre GET /auth/google/movil?redirect=<URL de la app>
// 2. El API redirige a Google; Google vuelve a GET /auth/google/callback
// 3. El API verifica la cuenta, crea un código de un solo uso (2 min) y abre
//    la app: <redirect>?codigo=...   (o ?error=... si algo falló)
// 4. La app cambia el código por { token, usuario } con POST /auth/google/canjear
//
// El JWT nunca viaja en una URL: solo el código, que vence rápido y se gasta.
import crypto from "node:crypto";

import jwt from "jsonwebtoken";

import {
  flujoNavegadorConfigurado,
  idTokenDesdeCodigo,
  urlAutorizacionGoogle,
  verificarCredencialGoogle,
} from "../lib/google.js";
import { errorPeticion } from "../utils/transacciones.js";
import { entrarConGoogle } from "./auth-google.controller.js";

const VIGENCIA_CODIGO_MS = 2 * 60 * 1000;
// Solo se vuelve a la app: Expo Go (exp://, exps://) o el esquema de la app.
// Nunca a una página web, para que nadie use esto para robar sesiones.
const REDIRECT_PERMITIDO = /^(exp|exps|pickyrentcar):\/\/[^\s]*$/i;

// Códigos de canje en memoria (un solo proceso del API). Si el API corriera
// en varias réplicas, habría que guardarlos en la base.
const codigos = new Map();

function limpiarVencidos() {
  const ahora = Date.now();
  for (const [codigo, valor] of codigos) {
    if (valor.expira < ahora) codigos.delete(codigo);
  }
}

const escaparHtml = (valor) =>
  String(valor).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * Vuelve a la app. No usa un 302: Chrome en Android bloquea saltar a un
 * esquema de app (pickyrentcar://, exp://) desde una redirección del servidor
 * si ya no cuenta como toque del usuario, y la pestaña se queda cargando.
 * Por eso responde una página que intenta abrir la app sola y además muestra
 * un botón (con el toque, Chrome siempre deja abrir la app).
 */
function volverALaApp(res, redirect, params) {
  const url = new URL(redirect);
  for (const [clave, valor] of Object.entries(params)) url.searchParams.set(clave, valor);
  const destino = url.toString();
  const titulo = params.error ? "No se pudo iniciar sesión" : "¡Listo!";
  const texto = params.error ? escaparHtml(params.error) : "Ya puedes volver a la app.";
  // JSON.stringify + escapar "<" evita cerrar el <script> desde el destino.
  const destinoJs = JSON.stringify(destino).replace(/</g, "\\u003c");

  res
    .status(200)
    .set("Cache-Control", "no-store")
    .type("html")
    .send(`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PickyRentCar</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
  <main style="max-width:360px;margin:24px;padding:32px 24px;background:#fff;border-radius:16px;text-align:center">
    <h1 style="font-size:20px;margin:0 0 8px">${titulo}</h1>
    <p style="margin:0 0 24px;color:#52525b">${texto}</p>
    <a id="volver" href="${escaparHtml(destino)}" style="display:block;background:#18181b;color:#fff;text-decoration:none;padding:14px 20px;border-radius:12px;font-weight:bold">Abrir PickyRentCar</a>
  </main>
  <script>window.location.replace(${destinoJs});</script>
</body></html>`);
}

function paginaError(res, status, mensaje) {
  res
    .status(status)
    .type("html")
    .send(`<!doctype html><meta charset="utf-8"><title>PickyRentCar</title><p style="font-family:sans-serif">${mensaje} Vuelve a la app e inténtalo de nuevo.</p>`);
}

/** GET /auth/google/movil?redirect=exp://... */
export const iniciarGoogleMovil = async (req, res) => {
  if (!flujoNavegadorConfigurado()) {
    return paginaError(res, 503, "El inicio de sesión con Google no está configurado.");
  }
  const redirect = String(req.query.redirect ?? "");
  if (!REDIRECT_PERMITIDO.test(redirect) || redirect.length > 500) {
    return paginaError(res, 400, "Dirección de regreso no válida.");
  }
  // "state" firmado: Google lo devuelve tal cual y así sabemos a qué app
  // volver, sin guardar nada y sin que nadie pueda cambiarlo.
  const state = jwt.sign(
    { tipo: "google-movil", redirect, n: crypto.randomBytes(8).toString("hex") },
    process.env.JWT_SECRET,
    { expiresIn: "10m" },
  );
  res.redirect(302, urlAutorizacionGoogle(state));
};

/** GET /auth/google/callback?code=...&state=...  (lo llama Google) */
export const callbackGoogleMovil = async (req, res) => {
  let redirect;
  try {
    const datos = jwt.verify(String(req.query.state ?? ""), process.env.JWT_SECRET);
    if (datos.tipo !== "google-movil" || !REDIRECT_PERMITIDO.test(datos.redirect)) throw new Error();
    redirect = datos.redirect;
  } catch {
    return paginaError(res, 400, "La solicitud venció o no es válida.");
  }

  // El usuario canceló o Google devolvió un error.
  if (req.query.error || !req.query.code) {
    return volverALaApp(res, redirect, { error: "Inicio de sesión con Google cancelado" });
  }

  try {
    const idToken = await idTokenDesdeCodigo(String(req.query.code));
    const google = await verificarCredencialGoogle(idToken);
    if (!google.emailVerificado || !google.email) {
      return volverALaApp(res, redirect, { error: "Tu cuenta de Google no tiene el correo verificado" });
    }
    const sesion = await entrarConGoogle(google);

    limpiarVencidos();
    const codigo = crypto.randomBytes(32).toString("base64url");
    codigos.set(codigo, { sesion, expira: Date.now() + VIGENCIA_CODIGO_MS });
    return volverALaApp(res, redirect, { codigo });
  } catch (error) {
    const mensaje = error.status === 409 ? error.message : "No se pudo iniciar sesión con Google";
    if (error.status !== 409) console.error(`[google-movil] ${error.message}`);
    return volverALaApp(res, redirect, { error: mensaje });
  }
};

/** POST /auth/google/canjear   body: { codigo } → { token, usuario } */
export const canjearCodigoGoogle = async (req, res) => {
  const codigo = String(req.body?.codigo ?? "");
  const guardado = codigos.get(codigo);
  codigos.delete(codigo); // un solo uso, aunque haya vencido
  if (!guardado || guardado.expira < Date.now()) {
    throw errorPeticion(400, "El inicio de sesión venció. Inténtalo de nuevo.");
  }
  res.json(guardado.sesion);
};

/** Solo para tests. */
export const _codigosParaTests = codigos;
