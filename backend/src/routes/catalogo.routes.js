import { Router } from "express";
import {
  obtenerCatalogoVehiculos,
  obtenerDetalleVehiculo,
  verificarDisponibilidadVehiculo,
} from "../controllers/catalogo.controller.js";

const router = Router();

router.get("/vehiculos", obtenerCatalogoVehiculos);
router.get("/vehiculos/:id", obtenerDetalleVehiculo);
router.get("/vehiculos/:id/disponibilidad", verificarDisponibilidadVehiculo);

export default router;