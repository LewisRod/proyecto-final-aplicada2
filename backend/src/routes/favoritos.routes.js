import { Router } from "express";
import {listarFavoritos,agregarFavorito,eliminarFavorito} from "../controllers/favoritos.controller.js";
import { verificarToken } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verificarToken);

router.get("/", listarFavoritos);
router.post("/:id", agregarFavorito);
router.delete("/:id", eliminarFavorito);

export default router;
