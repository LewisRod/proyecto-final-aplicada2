import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";

// Se simulan Prisma y el storage; rutas, JWT, roles y validaciones son reales.
const prisma = { usuario: {}, reserva: {} };
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });
mock.module(new URL("../src/lib/storage.js", import.meta.url).href, {
  exports: { keyDesdeUrlPublica: () => null },
});
const { default: cuentaRoutes } = await import("../src/routes/cuenta.routes.js");
const { default: reservasRoutes } = await import("../src/routes/reservas.routes.js");
const { errorMiddleware } = await import("../src/middlewares/error.middleware.js");

const ADMIN = "22222222-2222-4222-8222-222222222222";
const CLIENTE = "11111111-1111-4111-8111-111111111111";
const RESERVA = "33333333-3333-4333-8333-333333333333";
let server;
let base;
let rolActual;
const token = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
const pedir = async (ruta, { metodo = "GET", body, como = ADMIN } = {}) => {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token(como)}` },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};

before(() => {
  process.env.JWT_SECRET = "secreto-local-exclusivo-pruebas";
  const app = express();
  app.use(express.json());
  app.use("/cuenta", cuentaRoutes);
  app.use("/reservas", reservasRoutes);
  app.use(errorMiddleware);
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

beforeEach(() => {
  rolActual = "admin";
  prisma.usuario.findUnique = mock.fn(async ({ select }) =>
    select.passwordChangedAt ? { rol: rolActual, passwordChangedAt: null } : { banco: "BHD", tipoCuenta: "Ahorros", numeroCuenta: "123", titularCuenta: "Ana" },
  );
  prisma.usuario.update = mock.fn(async ({ data }) => data);
});

test("solo el admin lee y edita sus datos bancarios", async () => {
  assert.equal((await pedir("/cuenta/banco")).body.banco, "BHD");
  rolActual = "cliente";
  assert.equal((await pedir("/cuenta/banco")).status, 403);
  assert.equal((await pedir("/cuenta/banco", { metodo: "PUT", body: { banco: "X" } })).status, 403);
});

test("valida y limpia los datos bancarios", async () => {
  const r = await pedir("/cuenta/banco", {
    metodo: "PUT",
    body: { banco: "  Popular ", tipoCuenta: "Corriente", numeroCuenta: "", rol: "superadmin" },
  });
  assert.equal(r.status, 200);
  const { where, data } = prisma.usuario.update.mock.calls[0].arguments[0];
  assert.deepEqual(where, { id: ADMIN });
  assert.deepEqual(data, { banco: "Popular", numeroCuenta: null, tipoCuenta: "Corriente" });

  for (const body of [{ tipoCuenta: "Nomina" }, { banco: "x".repeat(81) }, { numeroCuenta: 5 }, { nombreEmpresa: "x".repeat(101) }, {}]) {
    assert.equal((await pedir("/cuenta/banco", { metodo: "PUT", body })).status, 400, JSON.stringify(body));
  }
});

test("el admin pone o quita el nombre de su empresa", async () => {
  await pedir("/cuenta/banco", { metodo: "PUT", body: { nombreEmpresa: "  Rent Macorís  " } });
  assert.deepEqual(prisma.usuario.update.mock.calls[0].arguments[0].data, { nombreEmpresa: "Rent Macorís" });
  await pedir("/cuenta/banco", { metodo: "PUT", body: { nombreEmpresa: "" } });
  assert.deepEqual(prisma.usuario.update.mock.calls[1].arguments[0].data, { nombreEmpresa: null });
});

test("el cliente ve los datos del dueño solo de su reserva por pagar", async () => {
  rolActual = "cliente";
  const dueno = { banco: "BHD", tipoCuenta: "Ahorros", numeroCuenta: "123", titularCuenta: "Ana" };
  prisma.reserva.findFirst = mock.fn(async () => ({ status: "pendiente_pago", vehiculo: { createdBy: dueno } }));
  const r = await pedir(`/reservas/mis-reservas/${RESERVA}/datos-pago`, { como: CLIENTE });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, dueno);
  assert.deepEqual(prisma.reserva.findFirst.mock.calls[0].arguments[0].where, { id: RESERVA, clientId: CLIENTE });

  prisma.reserva.findFirst = mock.fn(async () => ({ status: "confirmada", vehiculo: { createdBy: dueno } }));
  assert.equal((await pedir(`/reservas/mis-reservas/${RESERVA}/datos-pago`, { como: CLIENTE })).status, 409);
  prisma.reserva.findFirst = mock.fn(async () => null);
  assert.equal((await pedir(`/reservas/mis-reservas/${RESERVA}/datos-pago`, { como: CLIENTE })).status, 404);
  assert.equal((await pedir("/reservas/mis-reservas/abc/datos-pago", { como: CLIENTE })).status, 400);
});
