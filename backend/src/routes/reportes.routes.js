import { Router } from "express";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";
import {
  getIngresos,
  getVehiculosMasRentados,
  getEstadisticasReservas,
} from "../controllers/reportes.controller.js";

const router = Router();

router.use(verificarToken, soloAdmin);

router.get("/ingresos", getIngresos);
router.get("/vehiculos-mas-rentados", getVehiculosMasRentados);
router.get("/reservas", getEstadisticasReservas);

export default router;