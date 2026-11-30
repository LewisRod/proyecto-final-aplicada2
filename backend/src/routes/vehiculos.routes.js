import {
  listarVehiculos,
  obtenerVehiculo,
  crearVehiculo,
  actualizarVehiculo,
  eliminarVehiculo,
} from "../controllers/vehiculos.controller.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";
import express from "express";

const router = express.Router();

router.get("/", verificarToken, soloAdmin, listarVehiculos);
router.get("/:id", verificarToken, soloAdmin, obtenerVehiculo);
router.post("/", verificarToken, soloAdmin, crearVehiculo);
router.put("/:id", verificarToken, soloAdmin, actualizarVehiculo);
router.delete("/:id", verificarToken, soloAdmin, eliminarVehiculo);

export default router;
