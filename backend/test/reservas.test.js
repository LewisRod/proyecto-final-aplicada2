import assert from "node:assert/strict";
import { before, beforeEach, mock, test } from "node:test";
import { IncomingMessage, ServerResponse } from "node:http";
import { PassThrough } from "node:stream";
import express from "express";
import jwt from "jsonwebtoken";
import { Prisma } from "@prisma/client";

// Se simula únicamente Prisma: las rutas, JWT y middleware son los reales.
const prisma = { usuario: {}, vehiculo: {}, reserva: {}, pago: {} };
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });
const { default: reservasRoutes } = await import("../src/routes/reservas.routes.js");
const { default: pagosRoutes } = await import("../src/routes/pagos.routes.js");
const { errorMiddleware } = await import("../src/middlewares/error.middleware.js");
const { generarNumero } = await import("../src/controllers/reservas.controller.js");

const clienteId = "11111111-1111-4111-8111-111111111111";
const adminId = "22222222-2222-4222-8222-222222222222";
const vehiculoId = "33333333-3333-4333-8333-333333333333";
const reservaId = "44444444-4444-4444-8444-444444444444";
const pagoId = "55555555-5555-4555-8555-555555555555";
const otroId = "66666666-6666-4666-8666-666666666666";
const cliente = { id: clienteId, nombre: "Ana", email: "ana@example.com", telefono: "8095550100", rol: "cliente" };
const vehiculo = { id: vehiculoId, createdById: adminId, status: "available", dailyPrice: new Prisma.Decimal("1250.35") };
const solicitud = { vehiculoId, fechaInicio: "2027-01-10", fechaFin: "2027-01-14", ubicacion: " Cibao ", notas: " Temprano " };
const reservaBase = {
  id: reservaId, vehicleId: vehiculoId, clientId: clienteId,
  status: "pendiente", startDate: new Date("2027-01-10"), endDate: new Date("2027-01-14"),
  totalPrice: new Prisma.Decimal("5001.40"), vehiculo,
};

let app;
let tokenCliente;
let tokenAdmin;

before(() => {
  process.env.JWT_SECRET = "secreto-local-exclusivo-pruebas";
  tokenCliente = jwt.sign({ id: clienteId, rol: "cliente" }, process.env.JWT_SECRET);
  tokenAdmin = jwt.sign({ id: adminId, rol: "admin" }, process.env.JWT_SECRET);
  app = express();
  app.use(express.json());
  app.use("/reservas", reservasRoutes);
  app.use("/pagos", pagosRoutes);
  app.use(errorMiddleware);
});

beforeEach(() => {
  // soloAdmin lee el rol actual de la base: responder según el id del token.
  prisma.usuario.findUnique = mock.fn(async ({ where }) =>
    where.id === adminId ? { id: adminId, rol: "admin" } : cliente,
  );
  prisma.vehiculo.findFirst = mock.fn(async () => vehiculo);
  prisma.reserva.findFirst = mock.fn(async () => null);
  prisma.reserva.findUnique = mock.fn(async () => null);
  prisma.reserva.findMany = mock.fn(async () => []);
  prisma.reserva.create = mock.fn(async ({ data }) => ({ id: reservaId, ...data }));
  prisma.reserva.update = mock.fn(async ({ data }) => ({ ...reservaBase, ...data }));
  prisma.reserva.updateMany = mock.fn(async () => ({ count: 0 }));
  prisma.pago.updateMany = mock.fn(async () => ({ count: 0 }));
  prisma.pago.findFirst = mock.fn(async () => null);
  prisma.pago.findUnique = mock.fn(async () => null);
  prisma.pago.create = mock.fn(async ({ data }) => ({ id: pagoId, estado: "pendiente", ...data }));
  prisma.pago.update = mock.fn(async ({ data }) => ({ id: pagoId, ...data }));
  prisma.$transaction = mock.fn(async (operacion) => operacion(prisma));
});

// Inyectar mensajes HTTP en Express permite probar también sin abrir puertos.
const peticion = (ruta, { metodo = "GET", token = tokenCliente, body } = {}) =>
  new Promise((resolve) => {
    const contenido = body === undefined ? "" : JSON.stringify(body);
    const req = new IncomingMessage(new PassThrough());
    req.method = metodo;
    req.url = ruta;
    req.headers = {
      "content-type": "application/json",
      "content-length": String(Buffer.byteLength(contenido)),
      ...(token && { authorization: `Bearer ${token}` }),
    };
    const res = new ServerResponse(req);
    res.end = (datos) => {
      resolve({ status: res.statusCode, body: JSON.parse(String(datos)) });
      return res;
    };
    app.handle(req, res);
    req.push(contenido || null);
    if (contenido) req.push(null);
  });
const crear = (body = solicitud, token = tokenCliente) =>
  peticion("/reservas", { metodo: "POST", token, body });
const aceptar = (token = tokenAdmin) =>
  peticion(`/reservas/${reservaId}/aceptar`, { metodo: "PUT", token });

test("todas las rutas de reservas requieren JWT", async () => {
  for (const [metodo, ruta] of [
    ["POST", "/reservas"], ["GET", "/reservas/mis-reservas"],
    ["GET", `/reservas/mis-reservas/${reservaId}`], ["GET", "/reservas"],
    ["GET", `/reservas/${reservaId}`], ["PUT", `/reservas/${reservaId}/aceptar`],
  ]) {
    assert.equal((await peticion(ruta, { metodo, token: null })).status, 401);
  }
});

test("rechaza tokens inválidos y vencidos", async () => {
  for (const token of ["invalido", jwt.sign({ id: clienteId, rol: "cliente" }, process.env.JWT_SECRET, { expiresIn: -1 })]) {
    assert.equal((await crear(solicitud, token)).status, 401);
  }
});

test("cada rol solo accede a sus rutas", async () => {
  assert.equal((await crear(solicitud, tokenAdmin)).status, 403);
  assert.equal((await peticion("/reservas/mis-reservas", { token: tokenAdmin })).status, 403);
  assert.equal((await peticion(`/reservas/mis-reservas/${reservaId}`, { token: tokenAdmin })).status, 403);
  assert.equal((await peticion("/reservas")).status, 403);
  assert.equal((await peticion(`/reservas/${reservaId}`)).status, 403);
  assert.equal((await aceptar(tokenCliente)).status, 403);
});

test("calcula cuatro días y el total decimal; ignora precios, estado y cliente enviados", async () => {
  const respuesta = await crear({ ...solicitud, precioDiario: 1, precioTotal: 1, dailyPrice: 1, totalPrice: 1, status: "confirmada", estado: "confirmada", clientId: otroId, clientName: "Otro", createdById: otroId });
  assert.equal(respuesta.status, 201);
  assert.equal(respuesta.body.days, 4);
  assert.equal(respuesta.body.dailyPrice, "1250.35");
  assert.equal(respuesta.body.totalPrice, "5001.4");
  assert.equal(respuesta.body.status, "pendiente");
  assert.equal(respuesta.body.clientId, clienteId);
  assert.equal(respuesta.body.clientName, cliente.nombre);
  assert.equal(respuesta.body.clientEmail, cliente.email);
  assert.equal(respuesta.body.clientPhone, cliente.telefono);
  assert.equal(respuesta.body.location, "Cibao");
  assert.equal(respuesta.body.notes, "Temprano");
  assert.match(respuesta.body.numero, /^PKR-[2-9A-HJKMNP-Z]{6}$/);
  assert.deepEqual(prisma.$transaction.mock.calls[0].arguments[1], { isolationLevel: "Serializable" });
});

test("el código de reserva es aleatorio y no revela cuántas reservas hay", async () => {
  const numeros = new Set();
  for (let i = 0; i < 200; i++) numeros.add(generarNumero());
  assert.equal(numeros.size, 200);
  for (const numero of numeros) assert.match(numero, /^PKR-[2-9A-HJKMNP-Z]{6}$/);
});

test("no se puede reservar un vehículo eliminado", async () => {
  await crear();
  assert.equal(prisma.vehiculo.findFirst.mock.calls[0].arguments[0].where.deletedAt, null);
});

for (const [nombre, cambio] of [
  ["UUID numérico", { vehiculoId: 15 }], ["UUID inválido", { vehiculoId: "xyz" }],
  ["fecha imposible", { fechaInicio: "2027-02-30" }], ["fecha sin formato", { fechaInicio: "10/01/2027" }],
  ["fecha con hora", { fechaInicio: "2027-01-10T12:00:00Z" }], ["fecha ausente", { fechaFin: undefined }],
  ["año no bisiesto", { fechaInicio: "2027-02-29", fechaFin: "2027-03-01" }],
  ["año cero", { fechaInicio: "0000-01-01" }],
  ["mismo día", { fechaFin: solicitud.fechaInicio }], ["rango invertido", { fechaFin: "2027-01-09" }],
  ["ubicación objeto", { ubicacion: {} }], ["notas demasiado largas", { notas: "a".repeat(2001) }],
]) {
  test(`rechaza ${nombre} antes de escribir`, async () => {
    assert.equal((await crear({ ...solicitud, ...cambio })).status, 400);
    assert.equal(prisma.reserva.create.mock.callCount(), 0);
  });
}

test("rechaza un body ausente o de tipo arreglo", async () => {
  assert.equal((await peticion("/reservas", { metodo: "POST" })).status, 400);
  assert.equal((await crear([])).status, 400);
});

test("acepta año bisiesto y cuenta días sin depender del horario de verano", async () => {
  assert.equal((await crear({ ...solicitud, fechaInicio: "2028-02-28", fechaFin: "2028-03-01" })).body.days, 2);
  assert.equal((await crear({ ...solicitud, fechaInicio: "2027-03-13", fechaFin: "2027-03-15" })).body.days, 2);
});

test("no crea reservas si el usuario fue eliminado o dejó de ser cliente", async () => {
  prisma.usuario.findUnique = mock.fn(async () => null);
  assert.equal((await crear()).status, 401);
  prisma.usuario.findUnique = mock.fn(async () => ({ ...cliente, rol: "admin" }));
  assert.equal((await crear()).status, 403);
});

test("rechaza vehículos inexistentes, fuera de servicio, sin dueño o sin tarifa", async () => {
  prisma.vehiculo.findFirst = mock.fn(async () => null);
  assert.equal((await crear()).status, 404);
  for (const cambio of [{ status: "maintenance" }, { status: "in_use" }, { createdById: null }, { dailyPrice: new Prisma.Decimal(0) }]) {
    prisma.vehiculo.findFirst = mock.fn(async () => ({ ...vehiculo, ...cambio }));
    assert.equal((await crear()).status, 409);
  }
  assert.equal(prisma.reserva.create.mock.callCount(), 0);
});

test("rechaza totales fuera del decimal de la base de datos", async () => {
  prisma.vehiculo.findFirst = mock.fn(async () => ({ ...vehiculo, dailyPrice: new Prisma.Decimal("99999999.99") }));
  assert.equal((await crear()).status, 400);
});

test("bloquea cruces y extremos compartidos; excluye canceladas y finalizadas", async () => {
  prisma.reserva.findFirst = mock.fn(async ({ where }) => {
    assert.deepEqual(where.status, { notIn: ["cancelada", "finalizada"] });
    assert.equal(where.vehicleId, vehiculoId);
    const inicioExistente = new Date("2027-01-14");
    const finExistente = new Date("2027-01-16");
    return inicioExistente <= where.startDate.lte && finExistente >= where.endDate.gte ? { id: otroId } : null;
  });
  assert.equal((await crear()).status, 409);
  assert.equal((await crear({ ...solicitud, fechaFin: "2027-01-13" })).status, 201);
});

test("mis-reservas se resuelve como ruta propia y filtra por el cliente del JWT", async () => {
  prisma.reserva.findMany = mock.fn(async ({ where, orderBy, include }) => {
    assert.deepEqual(where, { clientId: clienteId });
    assert.deepEqual(orderBy, { createdAt: "desc" });
    assert.deepEqual(Object.keys(include.cliente.select).sort(), ["email", "id", "nombre", "telefono"]);
    assert.equal(include.vehiculo.select.imageUrls, true);
    return [{ id: reservaId }];
  });
  assert.deepEqual((await peticion("/reservas/mis-reservas")).body, [{ id: reservaId }]);
});

test("un cliente no obtiene el detalle de una reserva ajena", async () => {
  prisma.reserva.findFirst = mock.fn(async ({ where }) => {
    assert.deepEqual(where, { id: reservaId, clientId: clienteId });
    return null;
  });
  assert.equal((await peticion(`/reservas/mis-reservas/${reservaId}`)).status, 404);
});

test("lista y detalle del administrador se limitan a sus vehículos", async () => {
  prisma.reserva.findMany = mock.fn(async ({ where }) => {
    assert.deepEqual(where, { vehiculo: { createdById: adminId } });
    return [];
  });
  prisma.reserva.findFirst = mock.fn(async ({ where }) => {
    assert.deepEqual(where, { id: reservaId, vehiculo: { createdById: adminId } });
    return null;
  });
  assert.equal((await peticion("/reservas", { token: tokenAdmin })).status, 200);
  assert.equal((await peticion(`/reservas/${reservaId}`, { token: tokenAdmin })).status, 404);
});

test("valida UUID de los detalles y la aceptación", async () => {
  assert.equal((await peticion("/reservas/mis-reservas/15")).status, 400);
  assert.equal((await peticion("/reservas/15", { token: tokenAdmin })).status, 400);
  assert.equal((await peticion("/reservas/15/aceptar", { metodo: "PUT", token: tokenAdmin })).status, 400);
});

test("solo el dueño acepta una reserva pendiente y asigna 48 horas para pagar", async () => {
  prisma.reserva.findFirst = mock.fn(async ({ where }) => {
    if (where.id === reservaId) {
      assert.equal(where.vehiculo.createdById, adminId);
      return reservaBase;
    }
    assert.deepEqual(where.id, { not: reservaId });
    return null;
  });
  const antes = Date.now();
  const respuesta = await aceptar();
  assert.equal(respuesta.status, 200);
  assert.equal(respuesta.body.status, "pendiente_pago");
  const plazo = new Date(respuesta.body.paymentDueAt).getTime();
  assert.ok(plazo >= antes + 48 * 60 * 60 * 1000);
  assert.ok(plazo <= Date.now() + 48 * 60 * 60 * 1000);
});

test("no acepta reservas ajenas, ya gestionadas o que ahora se solapan", async () => {
  assert.equal((await aceptar()).status, 404);
  prisma.reserva.findFirst = mock.fn(async () => ({ ...reservaBase, status: "confirmada" }));
  assert.equal((await aceptar()).status, 409);
  prisma.reserva.findFirst = mock.fn(async ({ where }) => where.id === reservaId ? reservaBase : { id: otroId });
  assert.equal((await aceptar()).status, 409);
  assert.equal(prisma.reserva.update.mock.callCount(), 0);
});

test("flujo completo: crear, aceptar, reportar pago y confirmar", async () => {
  let reserva;
  let pago;
  prisma.reserva.create = mock.fn(async ({ data }) => (reserva = { id: reservaId, ...data }));
  prisma.reserva.findFirst = mock.fn(async ({ where }) => where.id === reservaId ? { ...reserva, vehiculo } : null);
  prisma.reserva.findUnique = mock.fn(async () => reserva);
  prisma.reserva.update = mock.fn(async ({ data }) => (reserva = { ...reserva, ...data }));
  prisma.pago.create = mock.fn(async ({ data }) => (pago = { id: pagoId, estado: "pendiente", ...data }));
  prisma.pago.findFirst = mock.fn(async () => pago?.estado === "pendiente" ? pago : null);
  prisma.pago.findUnique = mock.fn(async () => ({ ...pago, reserva: { ...reserva, vehiculo } }));
  prisma.pago.update = mock.fn(async ({ data }) => (pago = { ...pago, ...data }));

  assert.equal((await crear()).status, 201);
  const reporte = { reservationId: reservaId, metodoPago: "Transferencia", monto: 1, comprobantePath: `${clienteId}/${reservaId}/c.png` };
  assert.equal((await peticion("/pagos", { metodo: "POST", body: reporte })).status, 400);
  assert.equal((await aceptar()).status, 200);
  const pagoCreado = await peticion("/pagos", { metodo: "POST", body: reporte });
  assert.equal(pagoCreado.status, 201);
  assert.equal(pagoCreado.body.monto, "5001.4");
  assert.equal((await peticion("/pagos", { metodo: "POST", body: reporte })).status, 400);
  assert.equal((await peticion(`/pagos/${pagoId}/confirmar`, { metodo: "PUT", token: tokenAdmin })).status, 200);
  assert.equal(pago.estado, "completado");
  assert.equal(reserva.status, "confirmada");
});

test("rechazar un comprobante mantiene la reserva por pagar y permite reportar otro", async () => {
  prisma.pago.findUnique = mock.fn(async () => ({ id: pagoId, estado: "pendiente", reserva: { ...reservaBase, status: "pendiente_pago" } }));
  const rechazo = await peticion(`/pagos/${pagoId}/rechazar`, { metodo: "PUT", token: tokenAdmin, body: { motivoRechazo: " Comprobante ilegible " } });
  assert.equal(rechazo.status, 200);
  assert.equal(rechazo.body.estado, "fallido");
  // La reserva sigue por pagar, con 48 h nuevas para reportar otro pago.
  assert.equal(prisma.reserva.update.mock.callCount(), 1);
  const { data } = prisma.reserva.update.mock.calls[0].arguments[0];
  assert.deepEqual(Object.keys(data), ["paymentDueAt"]);
  assert.ok(data.paymentDueAt - Date.now() > 47 * 60 * 60 * 1000);
  prisma.reserva.findUnique = mock.fn(async () => ({ ...reservaBase, status: "pendiente_pago" }));
  assert.equal((await peticion("/pagos", { metodo: "POST", body: { reservationId: reservaId, metodoPago: "Efectivo" } })).status, 201);
});

test("el pago no puede confirmar una reserva cancelada ni ser gestionado por otro admin", async () => {
  prisma.pago.findUnique = mock.fn(async () => ({ id: pagoId, estado: "pendiente", reserva: { ...reservaBase, status: "cancelada" } }));
  assert.equal((await peticion(`/pagos/${pagoId}/confirmar`, { metodo: "PUT", token: tokenAdmin })).status, 409);
  const tokenAjeno = jwt.sign({ id: otroId, rol: "admin" }, process.env.JWT_SECRET);
  assert.equal((await peticion(`/pagos/${pagoId}/confirmar`, { metodo: "PUT", token: tokenAjeno })).status, 403);
  assert.equal(prisma.pago.update.mock.callCount(), 0);
  assert.equal(prisma.reserva.update.mock.callCount(), 0);
});

for (const code of ["P2034", "P2002"]) {
  test(`reintenta el conflicto concurrente ${code} y devuelve 409 si persiste`, async () => {
    let intentos = 0;
    prisma.$transaction = mock.fn(async (operacion) => {
      if (++intentos === 1) throw Object.assign(new Error("conflicto"), { code });
      return operacion(prisma);
    });
    assert.equal((await crear()).status, 201);
    assert.equal(intentos, 2);
    prisma.$transaction = mock.fn(async () => { throw Object.assign(new Error("conflicto"), { code }); });
    assert.equal((await crear()).status, 409);
    assert.equal(prisma.$transaction.mock.callCount(), 3);
  });
}

test("un cruce rechazado por PostgreSQL se informa como conflicto de disponibilidad", async () => {
  prisma.$transaction = mock.fn(async () => {
    throw Object.assign(new Error("restricción de exclusión"), {
      meta: { driverAdapterError: { cause: { originalCode: "23P01" } } },
    });
  });
  const respuesta = await aceptar();
  assert.equal(respuesta.status, 409);
  assert.match(respuesta.body.error, /no está disponible/);
});

// ---------------------------------------------------------------------------
// Cancelar, entregar, finalizar y vencimiento de 48 h.
// ---------------------------------------------------------------------------
const conEstado = (status, extra = {}) => {
  prisma.reserva.findFirst = mock.fn(async () => ({ ...reservaBase, status, ...extra }));
};
const put = (ruta, token = tokenAdmin, body) => peticion(ruta, { metodo: "PUT", token, body });

test("el admin cancela pendiente, por pagar o confirmada y anula los pagos en revisión", async () => {
  for (const status of ["pendiente", "pendiente_pago", "confirmada"]) {
    conEstado(status);
    const r = await put(`/reservas/${reservaId}/cancelar`);
    assert.equal(r.status, 200, status);
    assert.equal(r.body.status, "cancelada");
  }
  const anulacion = prisma.pago.updateMany.mock.calls.at(-1).arguments[0];
  assert.deepEqual(anulacion.where, { reservationId: reservaId, estado: "pendiente" });
  assert.equal(anulacion.data.estado, "fallido");
  // Solo reservas de sus vehículos.
  assert.deepEqual(prisma.reserva.findFirst.mock.calls.at(-1).arguments[0].where.vehiculo, { createdById: adminId });
});

test("no se cancela una renta en curso, finalizada o ya cancelada", async () => {
  for (const status of ["activa", "finalizada", "cancelada"]) {
    conEstado(status);
    assert.equal((await put(`/reservas/${reservaId}/cancelar`)).status, 409, status);
  }
  assert.equal(prisma.reserva.update.mock.callCount(), 0);
});

test("el cliente cancela la suya si no está pagada; nunca una ajena", async () => {
  conEstado("pendiente_pago");
  const r = await put(`/reservas/mis-reservas/${reservaId}/cancelar`, tokenCliente);
  assert.equal(r.status, 200);
  assert.deepEqual(prisma.reserva.findFirst.mock.calls[0].arguments[0].where, { id: reservaId, clientId: clienteId });

  conEstado("confirmada");
  const pagada = await put(`/reservas/mis-reservas/${reservaId}/cancelar`, tokenCliente);
  assert.equal(pagada.status, 409);
  assert.match(pagada.body.error, /contacta/);

  prisma.reserva.findFirst = mock.fn(async () => null);
  assert.equal((await put(`/reservas/mis-reservas/${reservaId}/cancelar`, tokenCliente)).status, 404);
  // Las rutas del admin no son para clientes y viceversa.
  assert.equal((await put(`/reservas/${reservaId}/cancelar`, tokenCliente)).status, 403);
  assert.equal((await put(`/reservas/mis-reservas/${reservaId}/cancelar`, tokenAdmin)).status, 403);
});

test("entregar: confirmada → activa; finalizar: activa → finalizada; otros estados 409", async () => {
  prisma.vehiculo.update = mock.fn(async ({ data }) => ({ ...vehiculo, ...data }));
  prisma.vehiculo.updateMany = mock.fn(async () => ({ count: 1 }));
  // El día de recogida ya llegó (hoy): se puede entregar.
  const hoy = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santo_Domingo" }).format(new Date())}T00:00:00.000Z`);
  conEstado("confirmada", { startDate: hoy });
  assert.equal((await put(`/reservas/${reservaId}/entregar`)).body.status, "activa");
  // Al entregar, el vehículo pasa a en uso.
  assert.deepEqual(prisma.vehiculo.update.mock.calls[0].arguments[0], {
    where: { id: vehiculoId },
    data: { status: "in_use" },
  });
  conEstado("activa");
  assert.equal((await put(`/reservas/${reservaId}/finalizar`)).body.status, "finalizada");
  // Al finalizar vuelve a disponible, solo si seguía en uso.
  assert.deepEqual(prisma.vehiculo.updateMany.mock.calls[0].arguments[0], {
    where: { id: vehiculoId, status: "in_use" },
    data: { status: "available" },
  });

  // Antes del día de recogida no se entrega.
  conEstado("confirmada");
  const temprano = await put(`/reservas/${reservaId}/entregar`);
  assert.equal(temprano.status, 409);
  assert.match(temprano.body.error, /10\/01\/2027/);
  assert.equal(prisma.vehiculo.update.mock.callCount(), 1);

  for (const status of ["pendiente", "pendiente_pago", "activa", "cancelada"]) {
    conEstado(status);
    assert.equal((await put(`/reservas/${reservaId}/entregar`)).status, 409, `entregar ${status}`);
  }
  for (const status of ["pendiente", "confirmada", "finalizada"]) {
    conEstado(status);
    assert.equal((await put(`/reservas/${reservaId}/finalizar`)).status, 409, `finalizar ${status}`);
  }
  assert.equal((await put("/reservas/abc/entregar")).status, 400);
  assert.equal((await put(`/reservas/${reservaId}/finalizar`, tokenCliente)).status, 403);
});

test("las reservas por pagar vencidas sin pago en revisión se cancelan antes de listar y de reservar", async () => {
  await peticion("/reservas/mis-reservas");
  await peticion("/reservas", { token: tokenAdmin });
  await crear();
  assert.equal(prisma.reserva.updateMany.mock.callCount(), 3);
  const { where, data } = prisma.reserva.updateMany.mock.calls[0].arguments[0];
  assert.equal(where.status, "pendiente_pago");
  assert.ok(where.paymentDueAt.lt <= new Date());
  assert.deepEqual(where.pagos, { none: { estado: "pendiente" } });
  assert.deepEqual(data, { status: "cancelada" });
  // Se ejecuta fuera de la transacción: un 409 posterior no lo revierte.
  assert.equal(prisma.$transaction.mock.callCount(), 1);
});

test("no se reporta un pago si el plazo de 48 h ya venció", async () => {
  prisma.reserva.findUnique = mock.fn(async () => ({
    ...reservaBase, status: "pendiente_pago", paymentDueAt: new Date(Date.now() - 1000),
  }));
  const r = await peticion("/pagos", { metodo: "POST", body: { reservationId: reservaId, metodoPago: "Efectivo" } });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /venció/);
});

test("valida referencia, notas y que el comprobante sea del cliente y de esa reserva", async () => {
  prisma.reserva.findUnique = mock.fn(async () => ({ ...reservaBase, status: "pendiente_pago" }));
  const pagar = (extra) => peticion("/pagos", {
    metodo: "POST",
    body: { reservationId: reservaId, metodoPago: "Transferencia", ...extra },
  });
  const sinComprobante = await pagar({ referencia: "123" });
  assert.equal(sinComprobante.status, 400);
  assert.match(sinComprobante.body.error, /comprobante/);
  assert.equal((await pagar({ referencia: { a: 1 } })).status, 400);
  assert.equal((await pagar({ notas: "x".repeat(1001) })).status, 400);
  assert.equal((await pagar({ comprobantePath: `${otroId}/${reservaId}/a.png` })).status, 400);
  assert.equal((await pagar({ comprobantePath: `${clienteId}/${reservaId}/../../x.png` })).status, 400);
  assert.equal(prisma.pago.create.mock.callCount(), 0);

  const ok = await pagar({ referencia: " 123 ", comprobantePath: `${clienteId}/${reservaId}/a.png` });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.referencia, "123");
});
