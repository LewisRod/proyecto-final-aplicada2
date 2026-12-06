import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, beforeEach, mock, test } from "node:test";
import express from "express";
import bcrypt from "bcryptjs";

// Se simulan Prisma y el envío de correo; rutas, validaciones y bcrypt son reales.
const prisma = { usuario: {}, tokenRecuperacion: {} };
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });

let correos;
let correoActivo;
mock.module(new URL("../src/lib/correo.js", import.meta.url).href, {
  exports: {
    correoConfigurado: () => correoActivo,
    correoRecuperacion: ({ enlace }) => ({ asunto: "x", texto: enlace, html: enlace }),
    enviarCorreo: async (datos) => {
      correos.push(datos);
    },
  },
});

// Estas pruebas repiten muchas peticiones desde una misma IP: el límite de
// intentos tiene sus propias pruebas en rate-limit.test.js.
const pasar = (req, res, next) => next();
mock.module(new URL("../src/middlewares/rate-limit.middleware.js", import.meta.url).href, {
  namedExports: {
    limiteLoginIp: pasar,
    limiteLoginEmail: pasar,
    limiteRegistro: pasar,
    limiteRecuperacion: pasar,
    limiteCambioPassword: pasar,
  },
});

const { default: authRoutes } = await import("../src/routes/auth.routes.js");
const { errorMiddleware } = await import("../src/middlewares/error.middleware.js");

const ID = "11111111-1111-4111-8111-111111111111";
const usuario = { id: ID, nombre: "Ana", email: "ana@gmail.com" };
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
const esperar = () => new Promise((r) => setTimeout(r, 20)); // el envío va en segundo plano

let server;
let base;
const pedir = async (ruta, body) => {
  const r = await fetch(base + ruta, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};

before(() => {
  process.env.JWT_SECRET = "secreto-local-exclusivo-pruebas";
  process.env.FRONTEND_URL = "http://localhost:3000";
  const app = express();
  app.use(express.json());
  app.use("/auth", authRoutes);
  app.use(errorMiddleware);
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

beforeEach(() => {
  correos = [];
  correoActivo = true;
  prisma.usuario.findUnique = mock.fn(async () => usuario);
  prisma.usuario.update = mock.fn(async ({ data }) => ({ ...usuario, ...data }));
  prisma.tokenRecuperacion.findFirst = mock.fn(async () => null);
  prisma.tokenRecuperacion.deleteMany = mock.fn(async () => ({ count: 0 }));
  prisma.tokenRecuperacion.create = mock.fn(async ({ data }) => data);
  prisma.tokenRecuperacion.updateMany = mock.fn(async () => ({ count: 1 }));
  prisma.tokenRecuperacion.findUnique = mock.fn(async () => ({ usuarioId: ID }));
  prisma.$transaction = mock.fn(async (arg) => (typeof arg === "function" ? arg(prisma) : Promise.all(arg)));
});

test("sin SMTP configurado responde 503", async () => {
  correoActivo = false;
  assert.equal((await pedir("/auth/recuperar", { email: "ana@gmail.com" })).status, 503);
});

test("email inválido responde 400", async () => {
  assert.equal((await pedir("/auth/recuperar", { email: "no-es-correo" })).status, 400);
});

test("correo registrado: envía un enlace y guarda solo el hash del código", async () => {
  const r = await pedir("/auth/recuperar", { email: " ANA@gmail.com " });
  await esperar();
  assert.equal(r.status, 200);
  assert.equal(correos.length, 1);
  assert.equal(correos[0].para, "ana@gmail.com");
  const token = new URL(correos[0].texto).searchParams.get("token");
  assert.ok(token.length >= 40);
  const guardado = prisma.tokenRecuperacion.create.mock.calls[0].arguments[0].data;
  assert.equal(guardado.tokenHash, sha(token));
  assert.ok(!JSON.stringify(guardado).includes(token));
  const minutos = (guardado.expiraAt - Date.now()) / 60000;
  assert.ok(minutos > 29 && minutos <= 30);
});

test("correo no registrado: misma respuesta y no envía nada", async () => {
  prisma.usuario.findUnique = mock.fn(async ({ where }) => (where.email === "ana@gmail.com" ? usuario : null));
  const r = await pedir("/auth/recuperar", { email: "nadie@gmail.com" });
  await esperar();
  assert.equal(correos.length, 0);
  const conCuenta = await pedir("/auth/recuperar", { email: "ana@gmail.com" });
  await esperar();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, conCuenta.body);
  assert.equal(correos.length, 1); // solo el de la cuenta que existe
});

test("pedirlo otra vez antes de 1 minuto no envía otro correo", async () => {
  prisma.tokenRecuperacion.findFirst = mock.fn(async () => ({ id: "reciente" }));
  const r = await pedir("/auth/recuperar", { email: "ana@gmail.com" });
  await esperar();
  assert.equal(r.status, 200);
  assert.equal(correos.length, 0);
});

test("restablecer con código válido guarda la nueva contraseña", async () => {
  const r = await pedir("/auth/restablecer", { token: "t".repeat(43), nueva: "NuevaClave1" });
  assert.equal(r.status, 200);
  const where = prisma.tokenRecuperacion.updateMany.mock.calls[0].arguments[0].where;
  assert.equal(where.tokenHash, sha("t".repeat(43)));
  assert.equal(where.usadoAt, null);
  const datos = prisma.usuario.update.mock.calls[0].arguments[0].data;
  assert.ok(await bcrypt.compare("NuevaClave1", datos.password));
  assert.ok(datos.passwordChangedAt instanceof Date); // invalida los tokens anteriores
});

test("código usado, vencido o inventado: 400 y no cambia nada", async () => {
  prisma.tokenRecuperacion.updateMany = mock.fn(async () => ({ count: 0 }));
  const r = await pedir("/auth/restablecer", { token: "x".repeat(43), nueva: "NuevaClave1" });
  assert.equal(r.status, 400);
  assert.equal(prisma.usuario.update.mock.callCount(), 0);
});

test("contraseña débil: 400 antes de tocar el código", async () => {
  const r = await pedir("/auth/restablecer", { token: "t".repeat(43), nueva: "debil" });
  assert.equal(r.status, 400);
  assert.equal(prisma.tokenRecuperacion.updateMany.mock.callCount(), 0);
});
