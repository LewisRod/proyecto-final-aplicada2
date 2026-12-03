import { Router } from "express";
import {
  crearReserva,
  listarMisReservas,
  obtenerMiReserva,
  listarReservas,
  obtenerReserva,
  aceptarReserva,
} from "../controllers/reservas.controller.js";
import { verificarToken, soloAdmin, soloCliente } from "../middlewares/auth.middleware.js";

const router = Router();
router.use(verificarToken);

router.post("/", soloCliente, crearReserva);
// Las rutas del cliente deben ir antes de /:id.
router.get("/mis-reservas", soloCliente, listarMisReservas);
router.get("/mis-reservas/:id", soloCliente, obtenerMiReserva);
router.get("/", soloAdmin, listarReservas);
router.get("/:id", soloAdmin, obtenerReserva);
router.put("/:id/aceptar", soloAdmin, aceptarReserva);

export default router;
