// Inicio de sesión con Google por navegador, para la app móvil (Expo Go y
// builds), donde el inicio nativo de Google no funciona en Expo Go.
//
// 1. La app crea un "verificador" secreto y abre en el navegador:
//      GET /auth/google/movil?reto=<sha256(verificador)>[&redirect=<URL de la app>]
// 2. El API redirige a Google con un "state" firmado; Google vuelve a
//      GET /auth/google/callback
// 3. El API verifica la cuenta y guarda el resultado bajo el "reto" (5 min).
//    Muestra "¡Listo!" (y, si hay redirect, un botón para abrir la app).
// 4. Al volver a la app, esta envía el verificador:
//      POST /auth/google/canjear { verificador } → { token, usuario }
//    Solo quien tiene el verificador puede canjear: el navegador solo vio su
//    hash. Así no dependemos de que el enlace de regreso abra la app (en Expo
//    Go eso no es fiable).
//
// Compatibilidad: si llega solo "redirect", se usa el código de un solo uso
// en el enlace de regreso (POST /auth/google/canjear { codigo }).
//
// El JWT nunca viaja en una URL.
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

const VIGENCIA_MS = 5 * 60 * 1000;
// Solo se vuelve a la app: Expo Go (exp://, exps://) o el esquema de la app.
// Nunca a una página web, para que nadie use esto para robar sesiones.
const REDIRECT_PERMITIDO = /^(exp|exps|pickyrentcar):\/\/[^\s]*$/i;
// SHA-256 en base64url sin relleno = 43 caracteres.
const RETO_VALIDO = /^[A-Za-z0-9_-]{43}$/;

// Resultados en memoria (un solo proceso del API). Si el API corriera en
// varias réplicas, habría que guardarlos en la base.
const codigos = new Map(); // codigo → { sesion, expira }
const porReto = new Map(); // reto → { sesion } | { error } + expira

const hashReto = (verificador) => crypto.createHash("sha256").update(verificador).digest("base64url");

function limpiarVencidos() {
  const ahora = Date.now();
  for (const mapa of [codigos, porReto]) {
    for (const [clave, valor] of mapa) if (valor.expira < ahora) mapa.delete(clave);
  }
}

const escaparHtml = (valor) =>
  String(valor).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * Página final en el navegador. Si hay enlace de regreso, intenta abrir la
 * app y muestra un botón (Chrome en Android bloquea abrir la app desde una
 * redirección del servidor, por eso no se usa un 302). Si no, solo pide
 * volver a la app: la app recoge la sesión con su verificador.
 */
function paginaFinal(res, { redirect, params = {}, error }) {
  let destino = null;
  if (redirect) {
    const url = new URL(redirect);
    for (const [clave, valor] of Object.entries(params)) url.searchParams.set(clave, valor);
    destino = url.toString();
  }
  const titulo = error ? "No se pudo iniciar sesión" : "¡Listo!";
  const texto = error
    ? escaparHtml(error)
    : "Cierra esta ventana para volver a PickyRentCar.";
  const boton = destino
    ? `<a id="volver" href="${escaparHtml(destino)}" style="display:block;background:#18181b;color:#fff;text-decoration:none;padding:14px 20px;border-radius:12px;font-weight:bold">Abrir PickyRentCar</a>`
    : "";
  // JSON.stringify + escapar "<" evita cerrar el <script> desde el destino.
  const script = destino
    ? `<script>window.location.replace(${JSON.stringify(destino).replace(/</g, "\\u003c")});</script>`
    : "";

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
    ${boton}
  </main>
  ${script}
</body></html>`);
}

function paginaError(res, status, mensaje) {
  res
    .status(status)
    .type("html")
    .send(`<!doctype html><meta charset="utf-8"><title>PickyRentCar</title><p style="font-family:sans-serif">${mensaje} Vuelve a la app e inténtalo de nuevo.</p>`);
}

/** GET /auth/google/movil?reto=...&redirect=exp://... (al menos uno de los dos) */
export const iniciarGoogleMovil = async (req, res) => {
  if (!flujoNavegadorConfigurado()) {
    return paginaError(res, 503, "El inicio de sesión con Google no está configurado.");
  }
  const redirect = req.query.redirect ? String(req.query.redirect) : null;
  const reto = req.query.reto ? String(req.query.reto) : null;
  if (redirect && (!REDIRECT_PERMITIDO.test(redirect) || redirect.length > 500)) {
    return paginaError(res, 400, "Dirección de regreso no válida.");
  }
  if (reto && !RETO_VALIDO.test(reto)) {
    return paginaError(res, 400, "Solicitud no válida.");
  }
  if (!redirect && !reto) {
    return paginaError(res, 400, "Solicitud no válida.");
  }
  // "state" firmado: Google lo devuelve tal cual y así sabemos a qué app
  // volver y bajo qué reto guardar, sin que nadie pueda cambiarlo.
  const state = jwt.sign(
    { tipo: "google-movil", redirect, reto, n: crypto.randomBytes(8).toString("hex") },
    process.env.JWT_SECRET,
    { expiresIn: "10m" },
  );
  res.redirect(302, urlAutorizacionGoogle(state));
};

/** GET /auth/google/callback?code=...&state=...  (lo llama Google) */
export const callbackGoogleMovil = async (req, res) => {
  let redirect;
  let reto;
  try {
    const datos = jwt.verify(String(req.query.state ?? ""), process.env.JWT_SECRET);
    if (datos.tipo !== "google-movil") throw new Error();
    redirect = datos.redirect && REDIRECT_PERMITIDO.test(datos.redirect) ? datos.redirect : null;
    reto = datos.reto && RETO_VALIDO.test(datos.reto) ? datos.reto : null;
    if (!redirect && !reto) throw new Error();
  } catch {
    return paginaError(res, 400, "La solicitud venció o no es válida.");
  }

  const terminar = (resultado) => {
    limpiarVencidos();
    const expira = Date.now() + VIGENCIA_MS;
    if (reto) porReto.set(reto, { ...resultado, expira });
    if (resultado.error) {
      return paginaFinal(res, { redirect, params: { error: resultado.error }, error: resultado.error });
    }
    const params = {};
    if (redirect) {
      const codigo = crypto.randomBytes(32).toString("base64url");
      codigos.set(codigo, { sesion: resultado.sesion, expira });
      params.codigo = codigo;
    }
    return paginaFinal(res, { redirect, params });
  };

  // El usuario canceló o Google devolvió un error.
  if (req.query.error || !req.query.code) {
    return terminar({ error: "Inicio de sesión con Google cancelado" });
  }

  try {
    const idToken = await idTokenDesdeCodigo(String(req.query.code));
    const google = await verificarCredencialGoogle(idToken);
    if (!google.emailVerificado || !google.email) {
      return terminar({ error: "Tu cuenta de Google no tiene el correo verificado" });
    }
    return terminar({ sesion: await entrarConGoogle(google) });
  } catch (error) {
    const mensaje = error.status === 409 ? error.message : "No se pudo iniciar sesión con Google";
    if (error.status !== 409) console.error(`[google-movil] ${error.message}`);
    return terminar({ error: mensaje });
  }
};

/**
 * POST /auth/google/canjear
 *   { verificador } → { token, usuario }  (404 si todavía no termina en Google)
 *   { codigo }      → { token, usuario }  (código del enlace de regreso)
 * Ambos son de un solo uso.
 */
export const canjearCodigoGoogle = async (req, res) => {
  limpiarVencidos();

  if (req.body?.verificador !== undefined) {
    const verificador = String(req.body.verificador);
    if (verificador.length < 32 || verificador.length > 200) {
      throw errorPeticion(400, "Solicitud no válida");
    }
    const reto = hashReto(verificador);
    const guardado = porReto.get(reto);
    if (!guardado) {
      return res.status(404).json({ error: "Todavía no terminas de iniciar sesión con Google" });
    }
    porReto.delete(reto);
    if (guardado.error) throw errorPeticion(409, guardado.error);
    return res.json(guardado.sesion);
  }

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
