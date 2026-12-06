import express from "express";
import { loggerMiddleware } from "./middlewares/logger.middleware.js";
import { errorMiddleware, notFoundMiddleware } from "./middlewares/error.middleware.js";
import authRoutes from "./routes/auth.routes.js";
import reportesRoutes from "./routes/reportes.routes.js";
import pagosRoutes from "./routes/pagos.routes.js";
import catalogoRoutes from "./routes/catalogo.routes.js";
import perfilRoutes from "./routes/perfil.routes.js";
import usuariosRoutes from "./routes/usuarios.routes.js";
import vehiculosRoutes from "./routes/vehiculos.routes.js";
import reservasRoutes from "./routes/reservas.routes.js";
import archivosRoutes from "./routes/archivos.routes.js";
import solicitudesRoutes from "./routes/solicitudes.routes.js";
import superadminRoutes from "./routes/superadmin.routes.js";
import favoritosRoutes from "./routes/favoritos.routes.js";
import cuentaRoutes from "./routes/cuenta.routes.js";

// Exportar la aplicación permite usar Supertest sin ejecutar app.listen aquí.
const app = express();

// Detrás de un proxy (Render, Nginx…) req.ip sería la IP del proxy y el límite
// de intentos bloquearía a todos juntos. TRUST_PROXY = número de proxies
// (ej. 1), "loopback", etc. Sin la variable no se confía en X-Forwarded-For.
const trustProxy = process.env.TRUST_PROXY?.trim();
if (trustProxy) app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);

app.use(express.json());
app.use(loggerMiddleware);

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRoutes);
app.use("/reportes", reportesRoutes);
app.use("/pagos", pagosRoutes);
app.use("/catalogo", catalogoRoutes);
app.use("/perfil", perfilRoutes);
app.use("/usuarios", usuariosRoutes);
app.use("/vehiculos", vehiculosRoutes);
app.use("/reservas", reservasRoutes);
app.use("/archivos", archivosRoutes);
app.use("/solicitudes-admin", solicitudesRoutes);
app.use("/superadmin", superadminRoutes);
app.use("/favoritos", favoritosRoutes);
app.use("/cuenta", cuentaRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
