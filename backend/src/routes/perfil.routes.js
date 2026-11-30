import { Router } from "express";

import {
  actualizarPerfil,
  obtenerPerfil,
} from "../controllers/perfil.controller.js";
import {
  soloCliente,
  verificarToken,
} from "../middlewares/auth.middleware.js";
import { validarPerfil } from "../middlewares/perfil.middleware.js";

const router = Router();

router.get("/", verificarToken, soloCliente, obtenerPerfil);
router.put("/", verificarToken, soloCliente, validarPerfil, actualizarPerfil);

export default router;
