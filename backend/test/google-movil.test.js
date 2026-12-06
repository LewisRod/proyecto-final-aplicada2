import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";

// Se simulan Prisma y Google; rutas, state firmado y códigos de canje son reales.
const prisma = { usuario: {} };
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });

let configurado;
let googleRespuesta;
mock.module(new URL("../src/lib/google.js", import.meta.url).href, {
  exports: {
    clientIdsGoogle: () => ["web-id"],
    flujoNavegadorConfigurado: () => configurado,
    urlAutorizacionGoogle: (state) => `https://accounts.google.com/o/oauth2/auth?state=${encodeURIComponent(state)}`,
    idTokenDesdeCodigo: async (code) => {
      if (code === "malo") throw new Error("invalid_grant");
      return "id-token";
    },
    verificarCredencialGoogle: async () => googleRespuesta,
  },
});

const { default: authRoutes } = await import("../src/routes/auth.routes.js");
const { errorMiddleware } = await import("../src/middlewares/error.middleware.js");

const ID = "11111111-1111-4111-8111-111111111111";
const APP = "exp://192.168.1.10:8081/--/auth/google";
const usuario = { id: ID, nombre: "Ana", email: "ana@gmail.com", rol: "cliente", telefono: null, avatarUrl: null };

let server;
let base;
const get = (ruta) => fetch(base + ruta, { redirect: "manual" });
const canjear = async (codigo) => {
  const r = await fetch(`${base}/auth/google/canjear`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ codigo }),
  });
  return { status: r.status, body: await r.json() };
};
/** Pide /movil y devuelve el state que se enviaría a Google. */
const iniciar = async () => {
  const r = await get(`/auth/google/movil?redirect=${encodeURIComponent(APP)}`);
  return new URL(r.headers.get("location")).searchParams.get("state");
};
const callback = (state, extra = "&code=bueno") =>
  get(`/auth/google/callback?state=${encodeURIComponent(state)}${extra}`);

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
  configurado = true;
  googleRespuesta = { googleId: "g-1", email: "ana@gmail.com", emailVerificado: true, nombre: "Ana", foto: null };
  prisma.usuario.findUnique = mock.fn(async ({ where }) => (where.googleId === "g-1" ? usuario : null));
  prisma.usuario.create = mock.fn(async ({ data }) => ({ ...usuario, ...data }));
  prisma.usuario.update = mock.fn(async ({ data }) => ({ ...usuario, ...data }));
});

test("sin configurar responde 503", async () => {
  configurado = false;
  assert.equal((await get(`/auth/google/movil?redirect=${encodeURIComponent(APP)}`)).status, 503);
});

test("solo acepta volver a la app (exp:// o pickyrentcar://), nunca a una web", async () => {
  for (const malo of ["https://malicioso.com", "javascript:alert(1)", ""]) {
    assert.equal((await get(`/auth/google/movil?redirect=${encodeURIComponent(malo)}`)).status, 400, malo);
  }
  const ok = await get(`/auth/google/movil?redirect=${encodeURIComponent("pickyrentcar://auth/google")}`);
  assert.equal(ok.status, 302);
});

test("redirige a Google con un state firmado que guarda la dirección de la app", async () => {
  const state = await iniciar();
  const datos = jwt.verify(state, process.env.JWT_SECRET);
  assert.equal(datos.redirect, APP);
  assert.equal(datos.tipo, "google-movil");
});

test("callback con state falso o alterado: 400 y no vuelve a ninguna parte", async () => {
  const falso = jwt.sign({ tipo: "google-movil", redirect: "https://malicioso.com" }, "otra-clave");
  const r = await callback(falso);
  assert.equal(r.status, 400);
  assert.equal(r.headers.get("location"), null);
});

test("si el usuario cancela en Google, vuelve a la app con error", async () => {
  const r = await callback(await iniciar(), "&error=access_denied");
  const destino = new URL(r.headers.get("location"));
  assert.ok(r.headers.get("location").startsWith(APP));
  assert.ok(destino.searchParams.get("error"));
});

test("flujo completo: vuelve con un código, el código da el JWT y solo sirve una vez", async () => {
  const r = await callback(await iniciar());
  assert.equal(r.status, 302);
  const destino = r.headers.get("location");
  assert.ok(destino.startsWith(APP));
  assert.ok(!destino.includes("token"), "el JWT no debe ir en la URL");
  const codigo = new URL(destino).searchParams.get("codigo");

  const primero = await canjear(codigo);
  assert.equal(primero.status, 200);
  assert.equal(jwt.verify(primero.body.token, process.env.JWT_SECRET).id, ID);
  assert.equal((await canjear(codigo)).status, 400);
});

test("correo con cuenta de contraseña: vuelve con el mensaje del 409", async () => {
  prisma.usuario.findUnique = mock.fn(async ({ where }) =>
    where.email ? { id: ID, password: "hash", googleId: null } : null,
  );
  const r = await callback(await iniciar());
  const error = new URL(r.headers.get("location")).searchParams.get("error");
  assert.match(error, /Ya existe una cuenta/);
});

test("si Google rechaza el code, vuelve con error genérico", async () => {
  const r = await callback(await iniciar(), "&code=malo");
  assert.equal(new URL(r.headers.get("location")).searchParams.get("error"), "No se pudo iniciar sesión con Google");
});

test("código inventado: 400", async () => {
  assert.equal((await canjear("no-existe")).status, 400);
});
