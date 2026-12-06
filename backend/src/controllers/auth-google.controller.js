import bcrypt from "bcryptjs";

import prisma from "../db.js";
import { clientIdsGoogle, verificarCredencialGoogle } from "../lib/google.js";
import { errorPeticion } from "../utils/transacciones.js";
import { generarToken } from "./auth.controller.js";

const datosUsuario = {
  id: true,
  nombre: true,
  email: true,
  rol: true,
  telefono: true,
  avatarUrl: true,
  createdAt: true,
};

// Misma regla que validarPassword en auth.middleware.js.
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const MAX_PASSWORD_BYTES = 72;

/** Verifica el ID token de Google del body ({ credential }). */
async function credencialGoogle(req) {
  if (clientIdsGoogle().length === 0) {
    throw Object.assign(new Error("El login con Google no está configurado"), { status: 503 });
  }
  const credential = req.body?.credential;
  if (typeof credential !== "string" || credential.length < 20 || credential.length > 5000) {
    throw errorPeticion(400, "Falta la credencial de Google");
  }
  let google;
  try {
    google = await verificarCredencialGoogle(credential);
  } catch {
    throw errorPeticion(401, "La credencial de Google no es válida o venció");
  }
  if (!google.emailVerificado || !google.email) {
    throw errorPeticion(401, "Tu cuenta de Google no tiene el correo verificado");
  }
  return google;
}

/**
 * POST /auth/google   body: { credential }
 * Inicia sesión (o registra) con Google y devuelve NUESTRO JWT, igual que
 * /auth/login. Reglas:
 * - Cuenta con ese googleId → entra.
 * - Correo existente SIN contraseña y sin Google → se vincula y entra.
 * - Correo existente CON contraseña → 409: debe entrar con su contraseña y
 *   vincular Google desde su sesión (POST /auth/google/vincular). Así nadie
 *   que registró antes ese correo con una contraseña queda con acceso a la
 *   cuenta de Google de otra persona.
 * - Correo nuevo → se crea como cliente (nunca admin).
 */
export const loginGoogle = async (req, res) => {
  const google = await credencialGoogle(req);
  res.json(await entrarConGoogle(google));
};

/**
 * Busca, vincula o crea el usuario de una cuenta de Google ya verificada y
 * devuelve { token, usuario }. Lo usan /auth/google y el flujo por navegador
 * de la app móvil. Lanza 409 si el correo ya tiene una cuenta con contraseña.
 */
export async function entrarConGoogle(google) {
  let usuario = await prisma.usuario.findUnique({
    where: { googleId: google.googleId },
    select: datosUsuario,
  });

  if (!usuario) {
    const porEmail = await prisma.usuario.findUnique({
      where: { email: google.email },
      select: { id: true, password: true, googleId: true },
    });

    if (porEmail?.password || porEmail?.googleId) {
      throw errorPeticion(
        409,
        "Ya existe una cuenta con ese correo. Inicia sesión con tu contraseña y vincula Google desde tu perfil.",
      );
    }

    usuario = porEmail
      ? await prisma.usuario.update({
          where: { id: porEmail.id },
          data: { googleId: google.googleId },
          select: datosUsuario,
        })
      : await prisma.usuario.create({
          data: {
            nombre: (google.nombre || google.email.split("@")[0]).slice(0, 100),
            email: google.email,
            googleId: google.googleId,
            avatarUrl: google.foto,
          },
          select: datosUsuario,
        });
  }

  return { token: generarToken(usuario), usuario };
}

/**
 * POST /auth/google/vincular   (token)   body: { credential }
 * Vincula una cuenta de Google a la sesión actual para poder entrar también
 * con Google.
 */
export const vincularGoogle = async (req, res) => {
  const google = await credencialGoogle(req);

  const otro = await prisma.usuario.findUnique({
    where: { googleId: google.googleId },
    select: { id: true },
  });
  if (otro && otro.id !== req.usuario.id) {
    throw errorPeticion(409, "Esa cuenta de Google ya está vinculada a otro usuario");
  }

  const usuario = await prisma.usuario.update({
    where: { id: req.usuario.id },
    data: { googleId: google.googleId },
    select: datosUsuario,
  });
  res.json({ usuario, googleVinculado: true });
};

/**
 * PUT /auth/password   (token)   body: { actual?, nueva }
 * - Con contraseña: exige la actual.
 * - Sin contraseña (entra solo con Google): la crea sin pedir "actual".
 */
export const guardarPassword = async (req, res) => {
  const { actual, nueva } = req.body ?? {};
  if (typeof nueva !== "string" || !PASSWORD_REGEX.test(nueva)) {
    throw errorPeticion(
      400,
      "La contraseña debe tener al menos 8 caracteres, con mayúscula, minúscula y número",
    );
  }
  if (Buffer.byteLength(nueva, "utf8") > MAX_PASSWORD_BYTES) {
    throw errorPeticion(400, "La contraseña es demasiado larga");
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id: req.usuario.id },
    select: { id: true, email: true, rol: true, password: true },
  });
  if (!usuario) throw errorPeticion(401, "El usuario ya no existe");

  if (usuario.password) {
    const valida =
      typeof actual === "string" && (await bcrypt.compare(actual, usuario.password));
    if (!valida) throw errorPeticion(400, "La contraseña actual no es correcta");
  }

  await prisma.usuario.update({
    where: { id: usuario.id },
    data: { password: await bcrypt.hash(nueva, 10), passwordChangedAt: new Date() },
  });
  // Los tokens anteriores dejan de valer: se devuelve uno nuevo para esta sesión.
  res.json({
    mensaje: usuario.password ? "Contraseña actualizada" : "Contraseña creada",
    token: generarToken(usuario),
  });
};
