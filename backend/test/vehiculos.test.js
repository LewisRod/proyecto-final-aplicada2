import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";

// Se simula Prisma; rutas, JWT, roles y validaciones son reales.
const prisma = { usuario: {}, vehiculo: {}, reserva: {} };
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });
const { default: vehiculosRoutes } = await import("../src/routes/vehiculos.routes.js");
const { errorMiddleware } = await import("../src/middlewares/error.middleware.js");

const ADMIN = "22222222-2222-4222-8222-222222222222";
const VEHICULO = "33333333-3333-4333-8333-333333333333";
let server;
let base;
const pedir = async (ruta, { metodo = "GET", body } = {}) => {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt.sign({ id: ADMIN }, process.env.JWT_SECRET)}`,
    },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};

before(() => {
  process.env.JWT_SECRET = "secreto-local-exclusivo-pruebas";
  const app = express();
  app.use(express.json());
  app.use("/vehiculos", vehiculosRoutes);
  app.use(errorMiddleware);
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

beforeEach(() => {
  prisma.usuario.findUnique = mock.fn(async () => ({ rol: "admin", passwordChangedAt: null }));
  prisma.vehiculo.findFirst = mock.fn(async () => ({ id: VEHICULO, plate: "A1", status: "in_use" }));
  prisma.vehiculo.update = mock.fn(async ({ data }) => ({ id: VEHICULO, ...data }));
  prisma.reserva.findFirst = mock.fn(async () => null);
});

test("la lista del admin indica la renta en curso y las reservas próximas", async () => {
  prisma.vehiculo.findMany = mock.fn(async () => [
    {
      id: VEHICULO,
      status: "in_use",
      reservas: [{ numero: "PKR-2026-0001", endDate: new Date("2026-12-20T00:00:00.000Z") }],
      _count: { reservas: 2 },
    },
    { id: "otro", status: "available", reservas: [], _count: { reservas: 0 } },
  ]);
  const { body } = await pedir("/vehiculos");
  assert.deepEqual(body, [
    { id: VEHICULO, status: "in_use", rentaActiva: { numero: "PKR-2026-0001", hasta: "2026-12-20" }, reservasProximas: 2 },
    { id: "otro", status: "available", rentaActiva: null, reservasProximas: 0 },
  ]);
  const { select } = prisma.vehiculo.findMany.mock.calls[0].arguments[0];
  assert.deepEqual(select.reservas.where, { status: "activa" });
  assert.deepEqual(select._count.select.reservas.where.status, { in: ["pendiente", "pendiente_pago", "confirmada"] });
});

test("no se cambia el estado de un vehículo rentado", async () => {
  prisma.reserva.findFirst = mock.fn(async () => ({
    numero: "PKR-2026-0001",
    endDate: new Date("2026-12-20T00:00:00.000Z"),
  }));
  const r = await pedir(`/vehiculos/${VEHICULO}`, { metodo: "PUT", body: { status: "maintenance" } });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /PKR-2026-0001.*20\/12\/2026/);
  assert.equal(prisma.vehiculo.update.mock.callCount(), 0);

  // Otros datos sí se pueden editar mientras está rentado.
  assert.equal((await pedir(`/vehiculos/${VEHICULO}`, { metodo: "PUT", body: { notes: "Revisar llantas" } })).status, 200);
});

test("sin renta en curso el estado se cambia normal", async () => {
  const r = await pedir(`/vehiculos/${VEHICULO}`, { metodo: "PUT", body: { status: "maintenance" } });
  assert.equal(r.status, 200);
  assert.equal(r.body.status, "maintenance");
});
