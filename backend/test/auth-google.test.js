import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

// Se simulan Prisma y la verificación de Google; rutas, JWT y bcrypt son reales.
const prisma = { usuario: {} };

// verificarToken consulta al usuario (rol y cambio de contraseña) antes que el
// controlador: esa consulta se responde aparte y el resto lo decide cada prueba.
const conSesion = (consulta) =>
  mock.fn(async (args) =>
    "passwordChangedAt" in (args.select ?? {})
      ? { rol: "cliente", passwordChangedAt: null }
      : consulta(args),
  );
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });

let respuestaGoogle;
mock.module(new URL("../src/lib/google.js", import.meta.url).href, {
  exports: {
    clientIdsGoogle: () => (process.env.GOOGLE_CLIENT_IDS ? ["web-id"] : []),
    // Flujo por navegador (app móvil): se prueba en google-movil.test.js.
    flujoNavegadorConfigurado: () => false,
    urlAutorizacionGoogle: () => "",
    idTokenDesdeCodigo: async () => "",
    verificarCredencialGoogle: async () => {
      if (respuestaGoogle instanceof Error) throw respuestaGoogle;
      return respuestaGoogle;
    },
  },
});

const { default: authRoutes } = await import("../src/routes/auth.routes.js");
const { errorMiddleware } = await import("../src/middlewares/error.middleware.js");

const ID = "11111111-1111-4111-8111-111111111111";
const OTRO = "22222222-2222-4222-8222-222222222222";
const CREDENCIAL = "x".repeat(40);
const google = { googleId: "g-123", email: "ana@gmail.com", emailVerificado: true, nombre: "Ana", foto: "https://foto" };
const usuario = { id: ID, nombre: "Ana", email: "ana@gmail.com", rol: "cliente", telefono: null, avatarUrl: null };

let app;
let server;
let base;

const pedir = async (metodo, ruta, body, token) => {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};

before(async () => {
  process.env.JWT_SECRET = "secreto-local-exclusivo-pruebas";
  app = express();
  app.use(express.json());
  app.use("/auth", authRoutes);
  app.use(errorMiddleware);
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

beforeEach(() => {
  process.env.GOOGLE_CLIENT_IDS = "web-id";
  respuestaGoogle = { ...google };
  prisma.usuario.findUnique = conSesion(async () => null);
  prisma.usuario.create = mock.fn(async ({ data }) => ({ ...usuario, ...data, id: ID }));
  prisma.usuario.update = mock.fn(async ({ data }) => ({ ...usuario, ...data }));
});

test("sin GOOGLE_CLIENT_IDS responde 503", async () => {
  delete process.env.GOOGLE_CLIENT_IDS;
  const r = await pedir("POST", "/auth/google", { credential: CREDENCIAL });
  assert.equal(r.status, 503);
});

test("sin credencial responde 400", async () => {
  assert.equal((await pedir("POST", "/auth/google", {})).status, 400);
});

test("credencial falsa o vencida responde 401", async () => {
  respuestaGoogle = new Error("Invalid token signature");
  assert.equal((await pedir("POST", "/auth/google", { credential: CREDENCIAL })).status, 401);
});

test("correo de Google sin verificar responde 401", async () => {
  respuestaGoogle = { ...google, emailVerificado: false };
  assert.equal((await pedir("POST", "/auth/google", { credential: CREDENCIAL })).status, 401);
});

test("cuenta ya vinculada (googleId) entra y recibe nuestro JWT", async () => {
  prisma.usuario.findUnique = conSesion(async ({ where }) => (where.googleId === "g-123" ? usuario : null));
  const r = await pedir("POST", "/auth/google", { credential: CREDENCIAL });
  assert.equal(r.status, 200);
  const payload = jwt.verify(r.body.token, process.env.JWT_SECRET);
  assert.equal(payload.id, ID);
  assert.equal(payload.rol, "cliente");
  assert.equal(prisma.usuario.create.mock.callCount(), 0);
});

test("correo existente CON contraseña: 409, no se vincula solo", async () => {
  prisma.usuario.findUnique = conSesion(async ({ where }) =>
    where.email ? { id: ID, password: "hash", googleId: null } : null,
  );
  const r = await pedir("POST", "/auth/google", { credential: CREDENCIAL });
  assert.equal(r.status, 409);
  assert.equal(prisma.usuario.update.mock.callCount(), 0);
});

test("correo existente SIN contraseña ni Google: se vincula y entra", async () => {
  prisma.usuario.findUnique = conSesion(async ({ where }) =>
    where.email ? { id: ID, password: null, googleId: null } : null,
  );
  const r = await pedir("POST", "/auth/google", { credential: CREDENCIAL });
  assert.equal(r.status, 200);
  assert.equal(prisma.usuario.update.mock.calls[0].arguments[0].data.googleId, "g-123");
});

test("correo nuevo: crea un CLIENTE sin contraseña", async () => {
  const r = await pedir("POST", "/auth/google", { credential: CREDENCIAL, rol: "admin" });
  assert.equal(r.status, 200);
  const data = prisma.usuario.create.mock.calls[0].arguments[0].data;
  assert.equal(data.googleId, "g-123");
  assert.equal(data.email, "ana@gmail.com");
  assert.equal(data.password, undefined);
  assert.equal(data.rol, undefined); // queda el valor por defecto: cliente
  assert.equal(r.body.usuario.rol, "cliente");
});

test("vincular una cuenta de Google que ya usa otro usuario: 409", async () => {
  prisma.usuario.findUnique = conSesion(async () => ({ id: OTRO }));
  const token = jwt.sign({ id: ID, rol: "cliente" }, process.env.JWT_SECRET);
  const r = await pedir("POST", "/auth/google/vincular", { credential: CREDENCIAL }, token);
  assert.equal(r.status, 409);
});

test("vincular Google a la sesión actual", async () => {
  const token = jwt.sign({ id: ID, rol: "cliente" }, process.env.JWT_SECRET);
  const r = await pedir("POST", "/auth/google/vincular", { credential: CREDENCIAL }, token);
  assert.equal(r.status, 200);
  assert.equal(prisma.usuario.update.mock.calls[0].arguments[0].where.id, ID);
});

test("crear contraseña sin tener una: no pide la actual", async () => {
  prisma.usuario.findUnique = conSesion(async () => ({ id: ID, password: null }));
  const token = jwt.sign({ id: ID, rol: "cliente" }, process.env.JWT_SECRET);
  const r = await pedir("PUT", "/auth/password", { nueva: "NuevaClave1" }, token);
  assert.equal(r.status, 200);
  const hash = prisma.usuario.update.mock.calls[0].arguments[0].data.password;
  assert.ok(await bcrypt.compare("NuevaClave1", hash));
  // Invalida los tokens anteriores y devuelve uno nuevo para esta sesión.
  assert.ok(prisma.usuario.update.mock.calls[0].arguments[0].data.passwordChangedAt instanceof Date);
  assert.equal(jwt.verify(r.body.token, process.env.JWT_SECRET).id, ID);
});

test("cambiar contraseña exige la actual correcta", async () => {
  const hash = await bcrypt.hash("ViejaClave1", 4);
  prisma.usuario.findUnique = conSesion(async () => ({ id: ID, password: hash }));
  const token = jwt.sign({ id: ID, rol: "cliente" }, process.env.JWT_SECRET);
  assert.equal((await pedir("PUT", "/auth/password", { nueva: "NuevaClave1" }, token)).status, 400);
  assert.equal((await pedir("PUT", "/auth/password", { actual: "Mala1234", nueva: "NuevaClave1" }, token)).status, 400);
  assert.equal((await pedir("PUT", "/auth/password", { actual: "ViejaClave1", nueva: "NuevaClave1" }, token)).status, 200);
});

test("contraseña nueva débil: 400", async () => {
  const token = jwt.sign({ id: ID, rol: "cliente" }, process.env.JWT_SECRET);
  assert.equal((await pedir("PUT", "/auth/password", { nueva: "corta" }, token)).status, 400);
});

test("login con contraseña en una cuenta que solo usa Google: 401 genérico", async () => {
  prisma.usuario.findUnique = conSesion(async () => ({ ...usuario, password: null }));
  const r = await pedir("POST", "/auth/login", { email: "ana@gmail.com", password: "Cualquiera1" });
  assert.equal(r.status, 401);
  assert.equal(r.body.error, "Credenciales inválidas");
});
