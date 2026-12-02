import "dotenv/config";
import app from "./app.js";

// Sin secreto no se pueden firmar ni verificar tokens: mejor no arrancar.
if (!process.env.JWT_SECRET?.trim()) {
  console.error("Falta la variable de entorno JWT_SECRET");
  process.exit(1);
}

// 4000 por defecto para no chocar con Next.js (3000) en desarrollo.
const PORT = Number(process.env.PORT) || 4000;

app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`);
});
