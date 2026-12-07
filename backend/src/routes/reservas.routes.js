import { Router } from "express";
import {
  crearReserva,
  listarMisReservas,
  obtenerMiReserva,
  listarReservas,
  obtenerReserva,
  aceptarReserva,
  cancelarReserva,
  cancelarMiReserva,
  entregarReserva,
  finalizarReserva,
} from "../controllers/reservas.controller.js";
import { datosPagoDeMiReserva } from "../controllers/banco.controller.js";
import { verificarToken, soloAdmin, soloCliente } from "../middlewares/auth.middleware.js";

const router = Router();
router.use(verificarToken);

router.post("/", soloCliente, crearReserva);
// Las rutas del cliente deben ir antes de /:id.
router.get("/mis-reservas", soloCliente, listarMisReservas);
router.get("/mis-reservas/:id", soloCliente, obtenerMiReserva);
router.put("/mis-reservas/:id/cancelar", soloCliente, cancelarMiReserva);
router.get("/mis-reservas/:id/datos-pago", soloCliente, datosPagoDeMiReserva);
router.get("/", soloAdmin, listarReservas);
router.get("/:id", soloAdmin, obtenerReserva);
router.put("/:id/aceptar", soloAdmin, aceptarReserva);
router.put("/:id/cancelar", soloAdmin, cancelarReserva);
router.put("/:id/entregar", soloAdmin, entregarReserva);
router.put("/:id/finalizar", soloAdmin, finalizarReserva);

export default router;
