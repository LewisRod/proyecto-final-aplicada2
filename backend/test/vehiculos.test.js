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

const eliminar = () => pedir(`/vehiculos/${VEHICULO}`, { metodo: "DELETE" });
const enMantenimiento = () => {
  prisma.vehiculo.findFirst = mock.fn(async () => ({ id: VEHICULO, status: "maintenance" }));
};

test("eliminar: solo desde mantenimiento", async () => {
  prisma.vehiculo.findFirst = mock.fn(async () => ({ id: VEHICULO, status: "available" }));
  prisma.vehiculo.delete = mock.fn();
  const r = await eliminar();
  assert.equal(r.status, 409);
  assert.match(r.body.error, /mantenimiento/);
  assert.equal(prisma.vehiculo.update.mock.callCount(), 0);
  assert.equal(prisma.vehiculo.delete.mock.callCount(), 0);
});

test("eliminar: bloqueado con renta en curso o reservas por venir", async () => {
  prisma.vehiculo.delete = mock.fn();
  prisma.reserva.findFirst = mock.fn(async () => ({ numero: "PKR-7K3QX9", endDate: new Date("2026-12-20T00:00:00.000Z") }));
  let r = await eliminar();
  assert.equal(r.status, 409);
  assert.match(r.body.error, /rentado \(PKR-7K3QX9\)/);

  enMantenimiento();
  prisma.reserva.findFirst = mock.fn(async ({ where }) =>
    where.status === "activa" ? null : { numero: "PKR-ABC234", startDate: new Date("2027-01-05T00:00:00.000Z") },
  );
  r = await eliminar();
  assert.equal(r.status, 409);
  assert.match(r.body.error, /PKR-ABC234.*05\/01\/2027/);
  const { where } = prisma.reserva.findFirst.mock.calls[1].arguments[0];
  assert.deepEqual(where.status, { in: ["pendiente", "pendiente_pago", "confirmada"] });
  assert.equal(prisma.vehiculo.update.mock.callCount(), 0);
  assert.equal(prisma.vehiculo.delete.mock.callCount(), 0);
});

test("eliminar con historial de reservas hace soft delete; sin reservas lo borra", async () => {
  enMantenimiento();
  prisma.vehiculo.delete = mock.fn(async () => ({}));
  prisma.reserva.count = mock.fn(async () => 3);
  let r = await eliminar();
  assert.equal(r.status, 200);
  assert.equal(r.body.conservado, true);
  assert.ok(prisma.vehiculo.update.mock.calls[0].arguments[0].data.deletedAt instanceof Date);
  assert.equal(prisma.vehiculo.delete.mock.callCount(), 0);

  prisma.reserva.count = mock.fn(async () => 0);
  r = await eliminar();
  assert.equal(r.status, 200);
  assert.equal(r.body.conservado, false);
  assert.equal(prisma.vehiculo.delete.mock.callCount(), 1);
});

test("un vehículo eliminado no aparece ni se puede editar, y su placa se puede reutilizar", async () => {
  prisma.vehiculo.findMany = mock.fn(async () => []);
  await pedir("/vehiculos");
  assert.equal(prisma.vehiculo.findMany.mock.calls[0].arguments[0].where.deletedAt, null);

  prisma.vehiculo.findFirst = mock.fn(async () => null);
  assert.equal((await pedir(`/vehiculos/${VEHICULO}`, { metodo: "PUT", body: { notes: "x" } })).status, 404);
  assert.equal(prisma.vehiculo.findFirst.mock.calls[0].arguments[0].where.deletedAt, null);

  prisma.vehiculo.create = mock.fn(async ({ data }) => ({ id: "nuevo", ...data }));
  const r = await pedir("/vehiculos", {
    metodo: "POST",
    body: { plate: "a123456", brand: "Toyota", model: "Corolla", year: 2022, dailyPrice: 2500 },
  });
  assert.equal(r.status, 201);
  // La placa repetida solo se busca entre los vehículos no eliminados.
  assert.deepEqual(prisma.vehiculo.findFirst.mock.calls.at(-1).arguments[0].where, { plate: "A123456", deletedAt: null });
});
