import { Router } from "express";

import {
  guardarPassword,
  loginGoogle,
  vincularGoogle,
} from "../controllers/auth-google.controller.js";
import { getSession, login, registrar } from "../controllers/auth.controller.js";
import {
  callbackGoogleMovil,
  canjearCodigoGoogle,
  iniciarGoogleMovil,
} from "../controllers/google-movil.controller.js";
import {
  recuperarPassword,
  restablecerPassword,
} from "../controllers/recuperacion.controller.js";
import {
  limiteCambioPassword,
  limiteLoginEmail,
  limiteLoginIp,
  limiteRecuperacion,
  limiteRegistro,
} from "../middlewares/rate-limit.middleware.js";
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
  limiteRegistro,
  validarNombre,
  validarEmail,
  validarPassword,
  registrar,
);
router.post("/login", limiteLoginIp, limiteLoginEmail, validarEmail, requerirPassword, login);
router.get("/session", verificarToken, getSession);

// Google (ID token) y contraseña para cuentas que entraban solo con Google.
router.post("/google", limiteLoginIp, loginGoogle);
router.post("/google/vincular", verificarToken, limiteCambioPassword, vincularGoogle);

// Google por navegador para la app móvil (Expo Go).
router.get("/google/movil", iniciarGoogleMovil);
router.get("/google/callback", callbackGoogleMovil);
router.post("/google/canjear", limiteLoginIp, canjearCodigoGoogle);
router.put("/password", verificarToken, limiteCambioPassword, guardarPassword);

// Recuperar contraseña por correo (enlace de un solo uso, 30 min).
router.post("/recuperar", limiteRecuperacion, recuperarPassword);
router.post("/restablecer", limiteRecuperacion, restablecerPassword);

export default router;
