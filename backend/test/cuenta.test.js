import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";

// Se simulan Prisma y el storage; rutas, JWT y validaciones son reales.
const prisma = { usuario: {} };
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });
const BASE = "https://storage.test/pickyrentcar-publico/";
mock.module(new URL("../src/lib/storage.js", import.meta.url).href, {
  exports: { keyDesdeUrlPublica: (url) => (url?.startsWith(BASE) ? url.slice(BASE.length) : null) },
});
const { default: cuentaRoutes } = await import("../src/routes/cuenta.routes.js");

const ADMIN = "22222222-2222-4222-8222-222222222222";
let server;
let base;
let token;
const pedir = async (metodo, body, conToken = true) => {
  const r = await fetch(`${base}/cuenta`, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(conToken && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};

before(() => {
  process.env.JWT_SECRET = "secreto-local-exclusivo-pruebas";
  token = jwt.sign({ id: ADMIN, rol: "admin" }, process.env.JWT_SECRET);
  const app = express();
  app.use(express.json());
  app.use("/cuenta", cuentaRoutes);
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

beforeEach(() => {
  prisma.usuario.findUnique = mock.fn(async () => ({
    id: ADMIN, nombre: "Admin", email: "a@x.com", rol: "admin", _count: { reservas: 0, favoritos: 0 },
  }));
  prisma.usuario.update = mock.fn(async ({ data }) => ({ id: ADMIN, rol: "admin", ...data }));
});

test("requiere sesión", async () => {
  assert.equal((await pedir("GET", undefined, false)).status, 401);
  assert.equal((await pedir("PUT", { nombre: "Ana" }, false)).status, 401);
});

test("un admin lee y edita su propia cuenta (a diferencia de /perfil)", async () => {
  const leer = await pedir("GET");
  assert.equal(leer.status, 200);
  assert.equal(leer.body.usuario.rol, "admin");

  const foto = `${BASE}avatars/${ADMIN}/a.webp`;
  const r = await pedir("PUT", { nombre: "  Nuevo Admin ", telefono: "809-555-0101", avatarUrl: foto });
  assert.equal(r.status, 200);
  const { where, data } = prisma.usuario.update.mock.calls[0].arguments[0];
  assert.deepEqual(where, { id: ADMIN });
  assert.deepEqual(data, { nombre: "Nuevo Admin", telefono: "809-555-0101", avatarUrl: foto });
});

test("no acepta campos extra ni fotos de otro usuario o externas", async () => {
  await pedir("PUT", { nombre: "Ana", rol: "superadmin", email: "x@y.com" });
  assert.deepEqual(Object.keys(prisma.usuario.update.mock.calls[0].arguments[0].data).filter(
    (k) => prisma.usuario.update.mock.calls[0].arguments[0].data[k] !== undefined,
  ), ["nombre"]);
  for (const avatarUrl of [`${BASE}avatars/otro/a.webp`, "https://malicioso.com/a.png", `${BASE}avatars/${ADMIN}/../x.png`]) {
    assert.equal((await pedir("PUT", { avatarUrl })).status, 400, avatarUrl);
  }
  assert.equal((await pedir("PUT", { nombre: "A" })).status, 400);
});
