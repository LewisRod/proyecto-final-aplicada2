import { Router } from "express";

import {
  guardarPassword,
  loginGoogle,
  vincularGoogle,
} from "../controllers/auth-google.controller.js";
import { getSession, login, registrar } from "../controllers/auth.controller.js";
import {
  recuperarPassword,
  restablecerPassword,
} from "../controllers/recuperacion.controller.js";
import {
  requerirPassword,
  validarEmail,
  validarNombre,
  validarPassword,
  verificarToken,
} from "../middlewares/auth.middleware.js";

const router = Router();

router.post(
  "/register",
  validarNombre,
  validarEmail,
  validarPassword,
  registrar,
);
router.post("/login", validarEmail, requerirPassword, login);
router.get("/session", verificarToken, getSession);

// Google (ID token) y contraseña para cuentas que entraban solo con Google.
router.post("/google", loginGoogle);
router.post("/google/vincular", verificarToken, vincularGoogle);
router.put("/password", verificarToken, guardarPassword);

// Recuperar contraseña por correo (enlace de un solo uso, 30 min).
router.post("/recuperar", recuperarPassword);
router.post("/restablecer", restablecerPassword);

export default router;
