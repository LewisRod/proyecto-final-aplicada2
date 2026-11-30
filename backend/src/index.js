import "dotenv/config";
import express from "express";

import { loggerMiddleware } from "./middlewares/logger.middleware.js";
import {
  errorMiddleware,
  notFoundMiddleware,
} from "./middlewares/error.middleware.js";
import authRoutes from "./routes/auth.routes.js";
import reportesRoutes from "./routes/reportes.routes.js";

import pagosRoutes from "./routes/pagos.routes.js";
import catalogoRoutes from "./routes/catalogo.routes.js"
import perfilRoutes from "./routes/perfil.routes.js";
import usuariosRoutes from "./routes/usuarios.routes.js";
import vehiculosRoutes from "./routes/vehiculos.routes.js";


// Sin secreto no se pueden firmar ni verificar tokens: mejor no arrancar.
if (!process.env.JWT_SECRET?.trim()) {
  console.error("Falta la variable de entorno JWT_SECRET");
  process.exit(1);
}

const app = express();

// 4000 por defecto para no chocar con Next.js (3000) en desarrollo.
const PORT = Number(process.env.PORT) || 4000;

app.use(express.json());
app.use(loggerMiddleware);

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRoutes);
app.use("/reportes", reportesRoutes);
app.use("/pagos", pagosRoutes);
app.use("/catalogo", catalogoRoutes)
app.use("/perfil", perfilRoutes);
app.use("/usuarios", usuariosRoutes);
app.use("/vehiculos", vehiculosRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`);
});
