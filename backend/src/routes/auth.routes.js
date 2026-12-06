import { Router } from "express";

import {
  guardarPassword,
  loginGoogle,
  vincularGoogle,
} from "../controllers/auth-google.controller.js";
import { getSession, login, registrar } from "../controllers/auth.controller.js";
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

export default router;
