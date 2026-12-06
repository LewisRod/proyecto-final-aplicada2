import assert from "node:assert/strict";
import crypto from "node:crypto";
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
/** El callback responde una página con el enlace de vuelta a la app. */
const destinoDe = async (r) => {
  const html = await r.text();
  const href = html.match(/id="volver" href="([^"]+)"/)?.[1];
  return href ? href.replace(/&amp;/g, "&") : null;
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
  assert.equal(await destinoDe(r), null);
});

test("si el usuario cancela en Google, vuelve a la app con error", async () => {
  const r = await callback(await iniciar(), "&error=access_denied");
  const href = await destinoDe(r);
  assert.ok(href.startsWith(APP));
  assert.ok(new URL(href).searchParams.get("error"));
});

test("flujo completo: vuelve con un código, el código da el JWT y solo sirve una vez", async () => {
  const r = await callback(await iniciar());
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("cache-control"), "no-store");
  const destino = await destinoDe(r);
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
  const error = new URL(await destinoDe(r)).searchParams.get("error");
  assert.match(error, /Ya existe una cuenta/);
});

test("si Google rechaza el code, vuelve con error genérico", async () => {
  const r = await callback(await iniciar(), "&code=malo");
  assert.equal(new URL(await destinoDe(r)).searchParams.get("error"), "No se pudo iniciar sesión con Google");
});

test("código inventado: 400", async () => {
  assert.equal((await canjear("no-existe")).status, 400);
});

test("la página de regreso no permite inyectar HTML ni cerrar el script", async () => {
  prisma.usuario.findUnique = mock.fn(async ({ where }) =>
    where.email ? { id: ID, password: "hash", googleId: null } : null,
  );
  const state = jwt.sign(
    { tipo: "google-movil", redirect: 'exp://x/--/a"><script>alert(1)</script>' },
    process.env.JWT_SECRET,
  );
  const html = await (await callback(state)).text();
  assert.ok(!html.includes("<script>alert(1)"), "no debe aparecer el script inyectado");
  assert.equal((html.match(/<script>/g) ?? []).length, 1);
});

// ---------------------------------------------------------------------------
// Modo con verificador (Expo Go): no depende del enlace de regreso.
// ---------------------------------------------------------------------------
const nuevoVerificador = () => crypto.randomBytes(32).toString("base64url");
const retoDe = (v) => crypto.createHash("sha256").update(v).digest("base64url");
const canjearV = async (verificador) => {
  const r = await fetch(`${base}/auth/google/canjear`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ verificador }),
  });
  return { status: r.status, body: await r.json() };
};
const iniciarConReto = async (reto) => {
  const r = await get(`/auth/google/movil?reto=${reto}`);
  return { status: r.status, state: r.headers.get("location") && new URL(r.headers.get("location")).searchParams.get("state") };
};

test("reto mal formado o sin reto ni redirect: 400", async () => {
  assert.equal((await get("/auth/google/movil?reto=corto")).status, 400);
  assert.equal((await get("/auth/google/movil")).status, 400);
});

test("verificador: antes de terminar en Google responde 404 (pendiente)", async () => {
  const v = nuevoVerificador();
  await iniciarConReto(retoDe(v));
  assert.equal((await canjearV(v)).status, 404);
});

test("verificador: flujo completo sin enlace de regreso y de un solo uso", async () => {
  const v = nuevoVerificador();
  const { status, state } = await iniciarConReto(retoDe(v));
  assert.equal(status, 302);
  const r = await callback(state);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /Cierra esta ventana/);
  assert.ok(!html.includes("<script>"), "sin redirect no hay script");
  assert.ok(!html.includes('id="volver"'), "sin redirect no hay botón");

  const primero = await canjearV(v);
  assert.equal(primero.status, 200);
  assert.equal(jwt.verify(primero.body.token, process.env.JWT_SECRET).id, ID);
  assert.equal((await canjearV(v)).status, 404);
});

test("verificador equivocado no obtiene la sesión de otro", async () => {
  const v = nuevoVerificador();
  const { state } = await iniciarConReto(retoDe(v));
  await callback(state);
  assert.equal((await canjearV(nuevoVerificador())).status, 404);
  assert.equal((await canjearV(v)).status, 200);
});

test("verificador: el 409 (correo con contraseña) llega a la app como error", async () => {
  prisma.usuario.findUnique = mock.fn(async ({ where }) =>
    where.email ? { id: ID, password: "hash", googleId: null } : null,
  );
  const v = nuevoVerificador();
  const { state } = await iniciarConReto(retoDe(v));
  await callback(state);
  const r = await canjearV(v);
  assert.equal(r.status, 409);
  assert.match(r.body.error, /Ya existe una cuenta/);
});
