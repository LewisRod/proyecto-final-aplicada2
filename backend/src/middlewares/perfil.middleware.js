import { MAX_NOMBRE } from "./auth.middleware.js";

const TELEFONO_REGEX = /^\+?[\d\s\-()]+$/;

const telefonoValido = (telefono) => {
  const digitos = telefono.replace(/\D/g, "").length;
  return TELEFONO_REGEX.test(telefono) && digitos >= 7 && digitos <= 15;
};

export const validarPerfil = (req, res, next) => {
  const { nombre, telefono } = req.body ?? {};

  if (nombre === undefined && telefono === undefined) {
    return res
      .status(400)
      .json({ error: "Debes enviar al menos nombre o telefono" });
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

  // null borra el teléfono.
  if (telefono !== undefined && telefono !== null) {
    if (typeof telefono !== "string" || !telefonoValido(telefono.trim())) {
      return res.status(400).json({ error: "El telefono no es válido" });
    }
    req.body.telefono = telefono.trim();
  }

  next();
};
