import { Router } from "express";
import multer from "multer";

import {
  borrarAvatar,
  borrarFotosVehiculo,
  subirAvatar,
  subirComprobante,
  subirFotoVehiculo,
  urlComprobante,
} from "../controllers/archivos.controller.js";
import { soloAdmin, soloCliente, verificarToken } from "../middlewares/auth.middleware.js";

const MB = 1024 * 1024;

/** Recibe un solo archivo en memoria (campo "archivo") con un tamaño máximo. */
const unArchivo = (maxMb) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMb * MB, files: 1 },
  }).single("archivo");

const router = Router();

router.use(verificarToken);

router.post("/vehiculos", soloAdmin, unArchivo(5), subirFotoVehiculo);
router.delete("/vehiculos", soloAdmin, borrarFotosVehiculo);

router.post("/avatar", unArchivo(2), subirAvatar);
router.delete("/avatar", borrarAvatar);

router.post("/comprobantes", soloCliente, unArchivo(5), subirComprobante);
router.get("/comprobantes/url", urlComprobante);

export default router;
