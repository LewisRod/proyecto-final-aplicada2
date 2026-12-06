import crypto from "node:crypto";

import bcrypt from "bcryptjs";

import prisma from "../db.js";
import { correoConfigurado, correoRecuperacion, enviarCorreo } from "../lib/correo.js";
import { errorPeticion } from "../utils/transacciones.js";

const MINUTOS_VALIDEZ = 30;
const ESPERA_ENTRE_ENVIOS_MS = 60 * 1000; // un correo por minuto por cuenta
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const MAX_PASSWORD_BYTES = 72;

const RESPUESTA_GENERICA = {
  mensaje: "Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.",
};

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

/**
 * Crea el código, lo guarda (solo el hash) y envía el correo. Corre en segundo
 * plano: la respuesta no espera el envío, así tarda lo mismo exista o no la
 * cuenta.
 */
async function enviarEnlace(usuario) {
  const reciente = await prisma.tokenRecuperacion.findFirst({
    where: { usuarioId: usuario.id, createdAt: { gt: new Date(Date.now() - ESPERA_ENTRE_ENVIOS_MS) } },
    select: { id: true },
  });
  if (reciente) return; // evita usar el formulario para llenar la bandeja de alguien

  const token = crypto.randomBytes(32).toString("base64url");
  await prisma.$transaction([
    // Un enlace nuevo invalida los anteriores.
    prisma.tokenRecuperacion.deleteMany({ where: { usuarioId: usuario.id, usadoAt: null } }),
    prisma.tokenRecuperacion.create({
      data: {
        usuarioId: usuario.id,
        tokenHash: hashToken(token),
        expiraAt: new Date(Date.now() + MINUTOS_VALIDEZ * 60 * 1000),
      },
    }),
  ]);

  const base = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");
  const enlace = `${base}/restablecer-contrasena?token=${token}`;
  const correo = correoRecuperacion({ nombre: usuario.nombre, enlace, minutos: MINUTOS_VALIDEZ });
  await enviarCorreo({ para: usuario.email, ...correo });
}

/**
 * POST /auth/recuperar   body: { email }
 * Siempre responde lo mismo, exista o no la cuenta.
 */
export const recuperarPassword = async (req, res) => {
  if (!correoConfigurado()) {
    throw Object.assign(new Error("El envío de correos no está configurado"), { status: 503 });
  }
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  if (!EMAIL_REGEX.test(email) || email.length > 100) {
    throw errorPeticion(400, "El email no es válido");
  }

  const usuario = await prisma.usuario.findUnique({
    where: { email },
    select: { id: true, nombre: true, email: true },
  });
  if (usuario) {
    enviarEnlace(usuario).catch((error) => {
      console.error(`[recuperar] no se pudo enviar el correo: ${error.message}`);
    });
  }
  res.json(RESPUESTA_GENERICA);
};

/**
 * POST /auth/restablecer   body: { token, nueva }
 * Valida el código del enlace (sin usar y sin vencer), guarda la contraseña
 * nueva y gasta el código. Sirve también para que una cuenta que solo entraba
 * con Google cree su contraseña.
 */
export const restablecerPassword = async (req, res) => {
  const { token, nueva } = req.body ?? {};
  if (typeof token !== "string" || token.length < 20 || token.length > 200) {
    throw errorPeticion(400, "El enlace no es válido o venció");
  }
  if (typeof nueva !== "string" || !PASSWORD_REGEX.test(nueva)) {
    throw errorPeticion(
      400,
      "La contraseña debe tener al menos 8 caracteres, con mayúscula, minúscula y número",
    );
  }
  if (Buffer.byteLength(nueva, "utf8") > MAX_PASSWORD_BYTES) {
    throw errorPeticion(400, "La contraseña es demasiado larga");
  }

  const hash = await bcrypt.hash(nueva, 10);
  const ahora = new Date();

  const cambiado = await prisma.$transaction(async (tx) => {
    // Gastar el código de forma atómica: solo una petición puede usarlo.
    const { count } = await tx.tokenRecuperacion.updateMany({
      where: { tokenHash: hashToken(token), usadoAt: null, expiraAt: { gt: ahora } },
      data: { usadoAt: ahora },
    });
    if (count !== 1) return false;

    const registro = await tx.tokenRecuperacion.findUnique({
      where: { tokenHash: hashToken(token) },
      select: { usuarioId: true },
    });
    await tx.usuario.update({ where: { id: registro.usuarioId }, data: { password: hash, passwordChangedAt: ahora } });
    // Cualquier otro enlace pendiente de esa cuenta deja de servir.
    await tx.tokenRecuperacion.deleteMany({
      where: { usuarioId: registro.usuarioId, usadoAt: null },
    });
    return true;
  });

  if (!cambiado) throw errorPeticion(400, "El enlace no es válido o venció");
  res.json({ mensaje: "Contraseña actualizada. Ya puedes iniciar sesión." });
};
