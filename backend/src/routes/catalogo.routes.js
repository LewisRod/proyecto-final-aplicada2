import { Router } from "express";
import {
  obtenerCatalogoVehiculos,
  obtenerDetalleVehiculo,
  verificarDisponibilidadVehiculo,
  obtenerFechasOcupadas,
} from "../controllers/catalogo.controller.js";

import { tokenOpcional } from "../middlewares/auth.middleware.js";

// Catálogo público: se ve sin cuenta. Con sesión, marca los favoritos.
const router = Router();

router.get("/vehiculos", tokenOpcional, obtenerCatalogoVehiculos);
router.get("/vehiculos/:id", tokenOpcional, obtenerDetalleVehiculo);
router.get("/vehiculos/:id/disponibilidad", tokenOpcional, verificarDisponibilidadVehiculo);
router.get("/vehiculos/:id/reservas", tokenOpcional, obtenerFechasOcupadas);

export default router;
