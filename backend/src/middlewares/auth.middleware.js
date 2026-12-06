import jwt from "jsonwebtoken";
import { Rol } from "@prisma/client";

import prisma from "../db.js";

export const MAX_NOMBRE = 100;
const MAX_EMAIL = 100;
const MAX_PASSWORD_BYTES = 72;

export const verificarToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];

  if (!authHeader) {
    return res.status(401).json({ error: "Token requerido" });
  }

  const [scheme, token] = authHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Formato de token inválido" });
  }

  try {
    req.usuario = jwt.verify(token, process.env.JWT_SECRET);

    next();
  } catch (error) {
    return res.status(401).json({ error: "Token inválido o expirado" });
  }
};

/**
 * Rol actual leído de la base, no del token: así un rol que el superadmin
 * concede o quita vale al instante, sin esperar a que el token venza.
 * Deja el valor en req.usuario.rol.
 */
const exigirRolActual = (rol, mensaje) => async (req, res, next) => {
  const usuario = req.usuario?.id
    ? await prisma.usuario.findUnique({ where: { id: req.usuario.id }, select: { rol: true } })
    : null;
  if (!usuario) {
    return res.status(401).json({ error: "El usuario ya no existe" });
  }
  req.usuario.rol = usuario.rol;
  if (usuario.rol !== rol) {
    return res.status(403).json({ error: mensaje });
  }
  next();
};

export const soloAdmin = exigirRolActual(
  Rol.admin,
  "Acceso denegado: requieres rol de administrador",
);

export const soloSuperadmin = exigirRolActual(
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
