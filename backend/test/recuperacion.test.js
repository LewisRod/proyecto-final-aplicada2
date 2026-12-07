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
    correoRecuperacion: ({ codigo, minutos }) => ({ asunto: "x", texto: codigo, html: codigo, minutos }),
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
const hashDe = (codigo) => sha(`${ID}:${codigo}`);
const vigente = (extra = {}) => ({ id: "tk", tokenHash: hashDe("123456"), intentos: 0, ...extra });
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
  prisma.tokenRecuperacion.update = mock.fn(async ({ data }) => data);
  prisma.$transaction = mock.fn(async (arg) => (typeof arg === "function" ? arg(prisma) : Promise.all(arg)));
});

test("sin SMTP configurado responde 503", async () => {
  correoActivo = false;
  assert.equal((await pedir("/auth/recuperar", { email: "ana@gmail.com" })).status, 503);
});

test("email inválido responde 400", async () => {
  assert.equal((await pedir("/auth/recuperar", { email: "no-es-correo" })).status, 400);
});

test("correo registrado: envía un código de 6 dígitos y guarda solo su hash", async () => {
  const r = await pedir("/auth/recuperar", { email: " ANA@gmail.com " });
  await esperar();
  assert.equal(r.status, 200);
  assert.equal(correos.length, 1);
  assert.equal(correos[0].para, "ana@gmail.com");
  const codigo = correos[0].texto;
  assert.match(codigo, /^\d{6}$/);
  const guardado = prisma.tokenRecuperacion.create.mock.calls[0].arguments[0].data;
  assert.equal(guardado.tokenHash, hashDe(codigo));
  assert.ok(!JSON.stringify(guardado).includes(codigo));
  const minutos = (guardado.expiraAt - Date.now()) / 60000;
  assert.ok(minutos > 14 && minutos <= 15);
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

const restablecer = (extra = {}) =>
  pedir("/auth/restablecer", { email: "ana@gmail.com", codigo: "123456", nueva: "NuevaClave1", ...extra });

test("restablecer con el código correcto guarda la nueva contraseña", async () => {
  prisma.tokenRecuperacion.findFirst = mock.fn(async () => vigente());
  const r = await restablecer();
  assert.equal(r.status, 200);
  const { where } = prisma.tokenRecuperacion.findFirst.mock.calls[0].arguments[0];
  assert.equal(where.usuarioId, ID);
  assert.equal(where.usadoAt, null);
  assert.deepEqual(where.intentos, { lt: 5 });
  assert.deepEqual(prisma.tokenRecuperacion.updateMany.mock.calls[0].arguments[0].where, { id: "tk", usadoAt: null });
  const datos = prisma.usuario.update.mock.calls[0].arguments[0].data;
  assert.ok(await bcrypt.compare("NuevaClave1", datos.password));
  assert.ok(datos.passwordChangedAt instanceof Date); // invalida las sesiones anteriores
});

test("código incorrecto: resta un intento y avisa cuántos quedan", async () => {
  prisma.tokenRecuperacion.findFirst = mock.fn(async () => vigente({ intentos: 1 }));
  const r = await restablecer({ codigo: "000000" });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /quedan 3 intentos/);
  assert.deepEqual(prisma.tokenRecuperacion.update.mock.calls[0].arguments[0].data, { intentos: 2 });
  assert.equal(prisma.usuario.update.mock.callCount(), 0);
});

test("el quinto intento fallido gasta el código", async () => {
  prisma.tokenRecuperacion.findFirst = mock.fn(async () => vigente({ intentos: 4 }));
  const r = await restablecer({ codigo: "000000" });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /no es válido o venció/);
  const { data } = prisma.tokenRecuperacion.update.mock.calls[0].arguments[0];
  assert.equal(data.intentos, 5);
  assert.ok(data.usadoAt instanceof Date);
});

test("sin código vigente, cuenta inexistente o datos mal formados: 400 sin cambiar nada", async () => {
  assert.equal((await restablecer()).status, 400); // no hay código vigente
  prisma.usuario.findUnique = mock.fn(async () => null);
  assert.equal((await restablecer()).status, 400);
  for (const extra of [{ codigo: "12345" }, { codigo: "abcdef" }, { email: "no-es-correo" }, { nueva: "debil" }]) {
    assert.equal((await restablecer(extra)).status, 400, JSON.stringify(extra));
  }
  assert.equal(prisma.usuario.update.mock.callCount(), 0);
  assert.equal(prisma.tokenRecuperacion.updateMany.mock.callCount(), 0);
});
