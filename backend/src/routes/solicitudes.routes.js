import { Router } from "express";

import { crearSolicitud, miSolicitud } from "../controllers/solicitudes.controller.js";
import { soloCliente, verificarToken } from "../middlewares/auth.middleware.js";

// Clientes que piden ser admin (dueños de flota).
const router = Router();
router.use(verificarToken, soloCliente);

router.post("/", crearSolicitud);
router.get("/mia", miSolicitud);

export default router;
