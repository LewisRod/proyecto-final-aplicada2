import jwt from "jsonwebtoken";
import { Rol } from "@prisma/client";

import prisma from "../db.js";

export const MAX_NOMBRE = 100;
const MAX_EMAIL = 100;
const MAX_PASSWORD_BYTES = 72;

/**
 * Valida el JWT y lo contrasta con la base: el usuario debe existir y el token
 * no puede ser anterior al último cambio de contraseña. El rol sale de la base,
 * no del token: así un rol que el superadmin concede o quita vale al instante.
 * Deja { id, email, rol } en req.usuario.
 */
export const verificarToken = async (req, res, next) => {
  const authHeader = req.headers["authorization"];

  if (!authHeader) {
    return res.status(401).json({ error: "Token requerido" });
  }

  const [scheme, token] = authHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Formato de token inválido" });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ error: "Token inválido o expirado" });
  }

  const usuario = payload?.id
    ? await prisma.usuario.findUnique({
        where: { id: payload.id },
        select: { rol: true, passwordChangedAt: true },
      })
    : null;
  if (!usuario) {
    return res.status(401).json({ error: "El usuario ya no existe" });
  }

  // iat y el cambio se comparan en segundos: un token emitido en el mismo
  // segundo del cambio (el que devuelve PUT /auth/password) sigue valiendo.
  if (
    usuario.passwordChangedAt &&
    !(payload.iat >= Math.floor(usuario.passwordChangedAt.getTime() / 1000))
  ) {
    return res.status(401).json({ error: "La sesión venció. Inicia sesión de nuevo" });
  }

  req.usuario = { ...payload, rol: usuario.rol };
  next();
};

/**
 * Para rutas públicas que muestran algo extra con sesión (p. ej. favoritos en
 * el catálogo). Sin token, o con uno inválido o vencido, sigue como visitante
 * (req.usuario queda sin definir) en vez de responder 401.
 */
export const tokenOpcional = (req, res, next) => {
  if (!req.headers["authorization"]) return next();
  const comoVisitante = {
    status: () => comoVisitante,
    json: () => {
      delete req.usuario;
      next();
    },
  };
  verificarToken(req, comoVisitante, next).catch(next);
};

const exigirRol = (rol, mensaje) => (req, res, next) => {
  if (req.usuario?.rol !== rol) {
    return res.status(403).json({ error: mensaje });
  }
  next();
};

export const soloAdmin = exigirRol(
  Rol.admin,
  "Acceso denegado: requieres rol de administrador",
);

export const soloSuperadmin = exigirRol(
  Rol.superadmin,
  "Acceso denegado: requieres rol de super administrador",
);

export const soloCliente = (req, res, next) => {
  if (req.usuario?.rol !== Rol.cliente) {
    return res.status(403).json({
      error: "Acceso denegado: esta ruta es para clientes",
    });
  }
  next();
};

export const validarNombre = (req, res, next) => {
  const nombre = req.body?.nombre;

  if (typeof nombre !== "string" || nombre.trim().length < 2) {
    return res
      .status(400)
      .json({ error: "El nombre debe tener al menos 2 caracteres" });
  }
  if (nombre.trim().length > MAX_NOMBRE) {
    return res.status(400).json({
      error: `El nombre no puede superar los ${MAX_NOMBRE} caracteres`,
    });
  }
  req.body.nombre = nombre.trim();
  next();
};

export const validarEmail = (req, res, next) => {
  const email = req.body?.email;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (typeof email !== "string" || !emailRegex.test(email.trim())) {
    return res.status(400).json({ error: "El email no es válido" });
  }
  if (email.trim().length > MAX_EMAIL) {
    return res.status(400).json({
      error: `El email no puede superar los ${MAX_EMAIL} caracteres`,
    });
  }
  req.body.email = email.trim().toLowerCase();
  next();
};

export const validarPassword = (req, res, next) => {
  const password = req.body?.password;
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

  if (typeof password !== "string" || !passwordRegex.test(password)) {
    return res.status(400).json({
      error:
        "La contraseña debe tener al menos 8 caracteres, con mayúscula, minúscula y número",
    });
  }
  // bcrypt ignora todo lo que pase de 72 bytes (tildes y ñ ocupan 2).
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    return res.status(400).json({ error: "La contraseña es demasiado larga" });
  }
  next();
};

export const requerirPassword = (req, res, next) => {
  const password = req.body?.password;

  if (typeof password !== "string" || password === "") {
    return res.status(400).json({ error: "Password requerido" });
  }
  next();
};
