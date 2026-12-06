import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";

const prisma = { usuario: {} };
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });

const { verificarToken, soloAdmin, soloCliente } = await import("../src/middlewares/auth.middleware.js");
const { errorMiddleware } = await import("../src/middlewares/error.middleware.js");

const ID = "11111111-1111-4111-8111-111111111111";
let server;
let base;
let fila; // lo que "devuelve" la base para el usuario

const firmar = (extra = {}, iat = Math.floor(Date.now() / 1000)) =>
  jwt.sign({ id: ID, email: "a@gmail.com", rol: "cliente", iat, ...extra }, process.env.JWT_SECRET);

const pedir = async (ruta, token) => {
  const r = await fetch(base + ruta, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: r.status, body: await r.json() };
};

before(() => {
  process.env.JWT_SECRET = "secreto-local-exclusivo-pruebas";
  const app = express();
  app.get("/yo", verificarToken, (req, res) => res.json(req.usuario));
  app.get("/cliente", verificarToken, soloCliente, (req, res) => res.json({ ok: true }));
  app.get("/admin", verificarToken, soloAdmin, (req, res) => res.json({ ok: true }));
  app.use(errorMiddleware);
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

beforeEach(() => {
  fila = { rol: "cliente", passwordChangedAt: null };
  prisma.usuario.findUnique = mock.fn(async () => fila);
});

test("sin token o con token falso: 401", async () => {
  assert.equal((await pedir("/yo")).status, 401);
  assert.equal((await pedir("/yo", "basura")).status, 401);
  assert.equal((await pedir("/yo", jwt.sign({ id: ID }, "otro-secreto"))).status, 401);
});

test("token vigente: pasa y el rol sale de la base, no del token", async () => {
  fila = { rol: "admin", passwordChangedAt: null };
  const r = await pedir("/yo", firmar({ rol: "cliente" }));
  assert.equal(r.status, 200);
  assert.equal(r.body.rol, "admin");
  assert.equal((await pedir("/admin", firmar({ rol: "cliente" }))).status, 200);
  assert.equal((await pedir("/cliente", firmar({ rol: "admin" }))).status, 403);
});

test("usuario borrado: 401", async () => {
  fila = null;
  assert.equal((await pedir("/yo", firmar())).status, 401);
});

test("token emitido antes del cambio de contraseña: 401; después o en el mismo segundo: pasa", async () => {
  const cambio = Math.floor(Date.now() / 1000);
  fila = { rol: "cliente", passwordChangedAt: new Date(cambio * 1000 + 400) };

  const viejo = await pedir("/yo", firmar({}, cambio - 10));
  assert.equal(viejo.status, 401);
  assert.match(viejo.body.error, /Inicia sesión de nuevo/);

  assert.equal((await pedir("/yo", firmar({}, cambio))).status, 200);
  assert.equal((await pedir("/yo", firmar({}, cambio + 5))).status, 200);
});
