import { Router } from "express";

import {
  listarUsuarios,
  obtenerUsuario,
} from "../controllers/usuarios.controller.js";
import { soloAdmin, verificarToken } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", verificarToken, soloAdmin, listarUsuarios);
router.get("/:id", verificarToken, soloAdmin, obtenerUsuario);

export default router;
