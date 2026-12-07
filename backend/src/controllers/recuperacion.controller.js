import crypto from "node:crypto";

import bcrypt from "bcryptjs";

import prisma from "../db.js";
import { correoConfigurado, correoRecuperacion, enviarCorreo } from "../lib/correo.js";
import { errorPeticion } from "../utils/transacciones.js";

// Recuperación con un código de 6 dígitos que llega por correo. No depende de
// ninguna URL: se escribe en la web o en la app junto con la contraseña nueva.
const MINUTOS_VALIDEZ = 15;
const MAX_INTENTOS = 5;
const ESPERA_ENTRE_ENVIOS_MS = 60 * 1000; // un correo por minuto por cuenta
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODIGO_REGEX = /^\d{6}$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const MAX_PASSWORD_BYTES = 72;

const RESPUESTA_GENERICA = {
  mensaje: "Si el correo está registrado, te enviamos un código para restablecer tu contraseña.",
};
const CODIGO_INVALIDO = "El código no es válido o venció. Pide uno nuevo.";

// El hash incluye la cuenta: el mismo código en dos cuentas da hashes distintos.
export const hashCodigo = (usuarioId, codigo) =>
  crypto.createHash("sha256").update(`${usuarioId}:${codigo}`).digest("hex");

const normalizarEmail = (valor) => String(valor ?? "").trim().toLowerCase();

/**
 * Crea el código, lo guarda (solo el hash) y envía el correo. Corre en segundo
 * plano: la respuesta no espera el envío, así tarda lo mismo exista o no la
 * cuenta.
 */
async function enviarCodigo(usuario) {
  const reciente = await prisma.tokenRecuperacion.findFirst({
    where: { usuarioId: usuario.id, createdAt: { gt: new Date(Date.now() - ESPERA_ENTRE_ENVIOS_MS) } },
    select: { id: true },
  });
  if (reciente) return; // evita usar el formulario para llenar la bandeja de alguien

  const codigo = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.$transaction([
    // Un código nuevo invalida los anteriores.
    prisma.tokenRecuperacion.deleteMany({ where: { usuarioId: usuario.id, usadoAt: null } }),
    prisma.tokenRecuperacion.create({
      data: {
        usuarioId: usuario.id,
        tokenHash: hashCodigo(usuario.id, codigo),
        expiraAt: new Date(Date.now() + MINUTOS_VALIDEZ * 60 * 1000),
      },
    }),
  ]);

  const correo = correoRecuperacion({ nombre: usuario.nombre, codigo, minutos: MINUTOS_VALIDEZ });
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
  const email = normalizarEmail(req.body?.email);
  if (!EMAIL_REGEX.test(email) || email.length > 100) {
    throw errorPeticion(400, "El email no es válido");
  }

  const usuario = await prisma.usuario.findUnique({
    where: { email },
    select: { id: true, nombre: true, email: true },
  });
  if (usuario) {
    enviarCodigo(usuario).catch((error) => {
      console.error(`[recuperar] no se pudo enviar el correo: ${error.message}`);
    });
  }
  res.json(RESPUESTA_GENERICA);
};

/**
 * POST /auth/restablecer   body: { email, codigo, nueva }
 * Valida el código (sin usar, sin vencer y con intentos disponibles), guarda la
 * contraseña nueva y gasta el código. Cada código fallido resta un intento; al
 * quinto deja de servir. Sirve también para que una cuenta que solo entraba
 * con Google cree su contraseña.
 */
export const restablecerPassword = async (req, res) => {
  const email = normalizarEmail(req.body?.email);
  const codigo = String(req.body?.codigo ?? "").trim();
  const { nueva } = req.body ?? {};
  if (!EMAIL_REGEX.test(email) || email.length > 100) {
    throw errorPeticion(400, "El email no es válido");
  }
  if (!CODIGO_REGEX.test(codigo)) {
    throw errorPeticion(400, "El código son 6 números");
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

  const usuario = await prisma.usuario.findUnique({ where: { email }, select: { id: true } });
  if (!usuario) throw errorPeticion(400, CODIGO_INVALIDO);

  const hash = await bcrypt.hash(nueva, 10);
  const ahora = new Date();

  const resultado = await prisma.$transaction(async (tx) => {
    const vigente = await tx.tokenRecuperacion.findFirst({
      where: { usuarioId: usuario.id, usadoAt: null, expiraAt: { gt: ahora }, intentos: { lt: MAX_INTENTOS } },
      orderBy: { createdAt: "desc" },
      select: { id: true, tokenHash: true, intentos: true },
    });
    if (!vigente) return { ok: false };

    const esperado = Buffer.from(vigente.tokenHash, "hex");
    const recibido = Buffer.from(hashCodigo(usuario.id, codigo), "hex");
    if (!crypto.timingSafeEqual(esperado, recibido)) {
      const intentos = vigente.intentos + 1;
      await tx.tokenRecuperacion.update({
        where: { id: vigente.id },
        // Al gastar el último intento el código queda inservible.
        data: { intentos, ...(intentos >= MAX_INTENTOS && { usadoAt: ahora }) },
      });
      return { ok: false, restantes: MAX_INTENTOS - intentos };
    }

    // Gastar el código de forma atómica: solo una petición puede usarlo.
    const { count } = await tx.tokenRecuperacion.updateMany({
      where: { id: vigente.id, usadoAt: null },
      data: { usadoAt: ahora },
    });
    if (count !== 1) return { ok: false };

    await tx.usuario.update({ where: { id: usuario.id }, data: { password: hash, passwordChangedAt: ahora } });
    await tx.tokenRecuperacion.deleteMany({ where: { usuarioId: usuario.id, usadoAt: null } });
    return { ok: true };
  });

  if (!resultado.ok) {
    if (resultado.restantes > 0) {
      throw errorPeticion(
        400,
        `Código incorrecto. Te ${resultado.restantes === 1 ? "queda 1 intento" : `quedan ${resultado.restantes} intentos`}.`,
      );
    }
    throw errorPeticion(400, CODIGO_INVALIDO);
  }
  res.json({ mensaje: "Contraseña actualizada. Ya puedes iniciar sesión." });
};
