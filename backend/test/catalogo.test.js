import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";

// Se simula Prisma; rutas, JWT y validaciones son las reales.
const prisma = { usuario: {}, vehiculo: {}, reserva: {} };
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });
const { default: catalogoRoutes } = await import("../src/routes/catalogo.routes.js");

const ID = "33333333-3333-4333-8333-333333333333";
let server;
let base;
let token;
const get = async (ruta) => {
  const r = await fetch(base + ruta, { headers: { Authorization: `Bearer ${token}` } });
  return { status: r.status, body: await r.json() };
};

before(() => {
  process.env.JWT_SECRET = "secreto-local-exclusivo-pruebas";
  token = jwt.sign({ id: "11111111-1111-4111-8111-111111111111", rol: "cliente" }, process.env.JWT_SECRET);
  const app = express();
  app.use("/catalogo", catalogoRoutes);
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

beforeEach(() => {
  // verificarToken lee el rol actual y si la contraseña cambió después del token.
  prisma.usuario.findUnique = mock.fn(async () => ({ rol: "cliente", passwordChangedAt: null }));
  prisma.vehiculo.findMany = mock.fn(async () => []);
  prisma.vehiculo.findFirst = mock.fn(async () => ({ id: ID, dailyPrice: "100", favoritos: [] }));
  prisma.reserva.findFirst = mock.fn(async () => null);
  prisma.reserva.findMany = mock.fn(async () => []);
  prisma.reserva.updateMany = mock.fn(async () => ({ count: 0 }));
});

test("fechas inválidas responden 400, no 500", async () => {
  for (const q of ["fechaInicio=hola&fechaFin=adios", "fechaInicio=2027-02-30&fechaFin=2027-03-01", "fechaInicio=2027-01-01"]) {
    assert.equal((await get(`/catalogo/vehiculos?${q}`)).status, 400, q);
  }
  assert.equal((await get(`/catalogo/vehiculos/${ID}/disponibilidad?fechaInicio=x&fechaFin=y`)).status, 400);
  assert.equal(prisma.vehiculo.findMany.mock.callCount(), 0);
});

test("filtrar por fechas libera antes las reservas por pagar vencidas", async () => {
  assert.equal((await get("/catalogo/vehiculos?fechaInicio=2027-01-01&fechaFin=2027-01-05")).status, 200);
  assert.equal(prisma.reserva.updateMany.mock.callCount(), 1);
  const { where } = prisma.vehiculo.findMany.mock.calls[0].arguments[0];
  assert.equal(where.reservas.none.startDate.lte.toISOString().slice(0, 10), "2027-01-05");
});

test("favoritos solo filtra con true o 1", async () => {
  await get("/catalogo/vehiculos?favoritos=false");
  assert.equal(prisma.vehiculo.findMany.mock.calls[0].arguments[0].where.favoritos, undefined);
  await get("/catalogo/vehiculos?favoritos=true");
  assert.ok(prisma.vehiculo.findMany.mock.calls[1].arguments[0].where.favoritos);
});

test("el catálogo y el detalle indican esFavorito del usuario autenticado", async () => {
  prisma.vehiculo.findMany = mock.fn(async () => [
    { id: "a", favoritos: [{ id: "f1" }], createdBy: { nombreEmpresa: "Rent Macorís" } },
    { id: "b", favoritos: [], createdBy: null },
  ]);
  const lista = await get("/catalogo/vehiculos");
  // La empresa del dueño sale como texto; no se expone el usuario.
  assert.deepEqual(lista.body, [
    { id: "a", empresa: "Rent Macorís", esFavorito: true },
    { id: "b", empresa: null, esFavorito: false },
  ]);
  assert.deepEqual(prisma.vehiculo.findMany.mock.calls[0].arguments[0].select.createdBy, {
    select: { nombreEmpresa: true },
  });
  assert.equal(
    prisma.vehiculo.findMany.mock.calls[0].arguments[0].select.favoritos.where.userId,
    "11111111-1111-4111-8111-111111111111",
  );

  prisma.vehiculo.findFirst = mock.fn(async () => ({
    id: ID,
    favoritos: [{ id: "f1" }],
    createdBy: { nombreEmpresa: "Rent Macorís" },
  }));
  const detalle = await get(`/catalogo/vehiculos/${ID}`);
  assert.deepEqual(detalle.body, { id: ID, empresa: "Rent Macorís", esFavorito: true });
});

test("id que no es UUID responde 400 en detalle, disponibilidad y fechas ocupadas", async () => {
  for (const ruta of ["/catalogo/vehiculos/abc", "/catalogo/vehiculos/abc/disponibilidad?fechaInicio=2027-01-01&fechaFin=2027-01-02", "/catalogo/vehiculos/abc/reservas"]) {
    assert.equal((await get(ruta)).status, 400, ruta);
  }
});

test("un error de la base no se muestra al cliente", async () => {
  prisma.reserva.findFirst = mock.fn(async () => { throw new Error("detalle interno de prisma"); });
  const r = await get(`/catalogo/vehiculos/${ID}/disponibilidad?fechaInicio=2027-01-01&fechaFin=2027-01-02`);
  assert.equal(r.status, 500);
  assert.ok(!r.body.error.includes("prisma"));
});

test("fechas ocupadas: solo rangos vigentes y sin datos de clientes", async () => {
  prisma.reserva.findMany = mock.fn(async () => [
    { startDate: new Date("2027-01-10T00:00:00Z"), endDate: new Date("2027-01-14T00:00:00Z") },
  ]);
  const r = await get(`/catalogo/vehiculos/${ID}/reservas`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, [{ fechaInicio: "2027-01-10", fechaFin: "2027-01-14" }]);
  const consulta = prisma.reserva.findMany.mock.calls[0].arguments[0];
  assert.deepEqual(consulta.where.status, { notIn: ["cancelada", "finalizada"] });
  assert.deepEqual(Object.keys(consulta.select), ["startDate", "endDate"]);
  assert.equal(prisma.reserva.updateMany.mock.callCount(), 1);

  prisma.vehiculo.findFirst = mock.fn(async () => null);
  assert.equal((await get(`/catalogo/vehiculos/${ID}/reservas`)).status, 404);
});

test("el catálogo es público: sin token o con token inválido responde como visitante", async () => {
  for (const headers of [{}, { Authorization: "Bearer no-es-un-jwt" }]) {
    prisma.vehiculo.findMany = mock.fn(async () => [{ id: ID, nombre: "Auto" }]);
    const r = await fetch(`${base}/catalogo/vehiculos?favoritos=true`, { headers });
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), [{ id: ID, nombre: "Auto", empresa: null, esFavorito: false }]);
    const { where, select } = prisma.vehiculo.findMany.mock.calls[0].arguments[0];
    // Sin sesión no se filtra ni se consulta ningún favorito.
    assert.equal(where.favoritos, undefined);
    assert.equal(select.favoritos, undefined);
  }
  assert.equal((await fetch(`${base}/catalogo/vehiculos/${ID}/reservas`)).status, 200);
});

test("con sesión marca los favoritos del usuario", async () => {
  prisma.vehiculo.findFirst = mock.fn(async () => ({ id: ID, favoritos: [{ id: "f" }] }));
  const r = await get(`/catalogo/vehiculos/${ID}`);
  assert.equal(r.body.esFavorito, true);
  const { select } = prisma.vehiculo.findFirst.mock.calls[0].arguments[0];
  assert.equal(select.favoritos.where.userId, "11111111-1111-4111-8111-111111111111");
});
