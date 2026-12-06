import { keyDesdeUrlPublica } from "../lib/storage.js";
import { MAX_NOMBRE } from "./auth.middleware.js";

// Un "+" opcional y grupos de dígitos (o dígitos entre paréntesis) separados
// por un espacio o un guion: "+1 (809) 555-0192", "(809)555-0192", "8095550192".
const TELEFONO_REGEX = /^\+?(?:\(\d+\)|\d+)(?:[\s-]?(?:\(\d+\)|\d+))*$/;

// El tope de largo también evita que la regex retroceda sin control.
const MAX_TELEFONO = 25;

const telefonoValido = (telefono) => {
  if (telefono.length > MAX_TELEFONO) return false;
  const digitos = telefono.replace(/\D/g, "").length;
  return TELEFONO_REGEX.test(telefono) && digitos >= 7 && digitos <= 15;
};

export const validarPerfil = (req, res, next) => {
  const { nombre, telefono, avatarUrl } = req.body ?? {};

  if (
    nombre === undefined &&
    telefono === undefined &&
    avatarUrl === undefined
  ) {
    return res
      .status(400)
      .json({ error: "Debes enviar al menos nombre, telefono o avatarUrl" });
  }

  if (nombre !== undefined) {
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
  }

  // null (o un texto vacío) borra el teléfono.
  if (telefono !== undefined) {
    if (telefono === null || (typeof telefono === "string" && !telefono.trim())) {
      req.body.telefono = null;
    } else if (typeof telefono !== "string" || !telefonoValido(telefono.trim())) {
      return res.status(400).json({ error: "El telefono no es válido" });
    } else {
      req.body.telefono = telefono.trim();
    }
  }

  // null quita la foto. Solo vale una foto subida por este usuario con
  // POST /archivos/avatar: nada de URLs externas ni de otro usuario.
  if (avatarUrl !== undefined && avatarUrl !== null) {
    const key =
      typeof avatarUrl === "string" ? keyDesdeUrlPublica(avatarUrl.trim()) : null;
    if (!key || key.includes("..") || !key.startsWith(`avatars/${req.usuario.id}/`)) {
      return res.status(400).json({ error: "La foto de perfil no es válida" });
    }
    req.body.avatarUrl = avatarUrl.trim();
  }

  next();
};
