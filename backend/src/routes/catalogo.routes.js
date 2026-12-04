import { Router } from "express";
import {
  obtenerCatalogoVehiculos,
  obtenerDetalleVehiculo,
  verificarDisponibilidadVehiculo,
} from "../controllers/catalogo.controller.js";

import {
  verificarToken,
  soloAdmin,
  soloCliente,
} from "../middlewares/auth.middleware.js";


const router = Router();

router.get("/vehiculos", verificarToken , obtenerCatalogoVehiculos);
router.get("/vehiculos/:id", verificarToken, obtenerDetalleVehiculo);
router.get("/vehiculos/:id/disponibilidad",verificarToken, verificarDisponibilidadVehiculo);

export default router;
