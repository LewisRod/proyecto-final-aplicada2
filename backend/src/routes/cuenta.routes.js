import { Router } from "express";

import { actualizarDatosBancarios, obtenerDatosBancarios } from "../controllers/banco.controller.js";
import { actualizarPerfil, obtenerPerfil } from "../controllers/perfil.controller.js";
import { soloAdmin, verificarToken } from "../middlewares/auth.middleware.js";
import { validarPerfil } from "../middlewares/perfil.middleware.js";

// Datos de la propia cuenta para CUALQUIER rol (cliente, admin, superadmin).
// /perfil sigue siendo solo para clientes; esta ruta permite al administrador
// editar su nombre, teléfono y foto con las mismas validaciones.
const router = Router();

router.get("/", verificarToken, obtenerPerfil);
router.put("/", verificarToken, validarPerfil, actualizarPerfil);
// Datos bancarios del dueño de flota (los ven sus clientes al pagar).
router.get("/banco", verificarToken, soloAdmin, obtenerDatosBancarios);
router.put("/banco", verificarToken, soloAdmin, actualizarDatosBancarios);

export default router;
