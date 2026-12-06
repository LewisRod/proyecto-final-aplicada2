import { Router } from "express";

import {
  aprobarSolicitud,
  cambiarRol,
  listarSolicitudes,
  listarUsuarios,
  rechazarSolicitud,
} from "../controllers/solicitudes.controller.js";
import { soloSuperadmin, verificarToken } from "../middlewares/auth.middleware.js";

// Administración de la plataforma: quién puede ser admin.
const router = Router();
router.use(verificarToken, soloSuperadmin);

router.get("/solicitudes", listarSolicitudes);
router.put("/solicitudes/:id/aprobar", aprobarSolicitud);
router.put("/solicitudes/:id/rechazar", rechazarSolicitud);
router.get("/usuarios", listarUsuarios);
router.put("/usuarios/:id/rol", cambiarRol);

export default router;
