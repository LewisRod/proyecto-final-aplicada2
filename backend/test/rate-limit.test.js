import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import express from "express";

// Prisma y el correo se simulan; rutas, middlewares y limitadores son reales.
const prisma = { usuario: { findUnique: async () => null }, tokenRecuperacion: {} };
mock.module(new URL("../src/db.js", import.meta.url).href, { exports: { default: prisma } });
mock.module(new URL("../src/lib/correo.js", import.meta.url).href, {
  exports: {
    correoConfigurado: () => true,
    correoRecuperacion: () => ({}),
    enviarCorreo: async () => {},
  },
});

const { default: authRoutes } = await import("../src/routes/auth.routes.js");
const { crearLimitador } = await import("../src/middlewares/rate-limit.middleware.js");
const { errorMiddleware } = await import("../src/middlewares/error.middleware.js");

let server;
let base;

const levantar = (montar) => {
  const app = express();
  app.set("trust proxy", 1); // para simular IPs distintas con X-Forwarded-For
  app.use(express.json());
  montar(app);
  app.use(errorMiddleware);
  return new Promise((resolve) => {
    const s = app.listen(0, () => resolve({ s, url: `http://localhost:${s.address().port}` }));
  });
};

const post = async (url, ruta, body, ip = "10.0.0.1") => {
  const r = await fetch(url + ruta, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": ip },
    body: JSON.stringify(body),
  });
  return { status: r.status, headers: r.headers, body: await r.json() };
};

before(async () => {
  process.env.JWT_SECRET = "secreto-local-exclusivo-pruebas";
  ({ s: server, url: base } = await levantar((app) => app.use("/auth", authRoutes)));
});
after(() => server.close());

test("login: tras 10 fallos desde la misma IP responde 429 con Retry-After", async () => {
  const ip = "10.1.0.1";
  for (let i = 0; i < 10; i++) {
    const r = await post(base, "/auth/login", { email: `u${i}@gmail.com`, password: "x" }, ip);
    assert.equal(r.status, 401);
  }
  const r = await post(base, "/auth/login", { email: "otro@gmail.com", password: "x" }, ip);
  assert.equal(r.status, 429);
  assert.match(r.body.error, /Demasiados intentos/);
  assert.ok(r.headers.get("retry-after"));

  // Otra IP no queda afectada.
  const otra = await post(base, "/auth/login", { email: "otro@gmail.com", password: "x" }, "10.1.0.2");
  assert.equal(otra.status, 401);
});

test("login: tras 10 fallos contra el mismo correo se bloquea aunque cambie la IP", async () => {
  for (let i = 0; i < 10; i++) {
    const r = await post(base, "/auth/login", { email: "Victima@Gmail.com", password: "x" }, `10.2.0.${i + 1}`);
    assert.equal(r.status, 401);
  }
  const r = await post(base, "/auth/login", { email: "victima@gmail.com", password: "x" }, "10.2.0.99");
  assert.equal(r.status, 429);
});

test("recuperar contraseña: la sexta petición desde una IP responde 429", async () => {
  const ip = "10.3.0.1";
  for (let i = 0; i < 5; i++) {
    const r = await post(base, "/auth/recuperar", { email: "a@gmail.com" }, ip);
    assert.equal(r.status, 200);
  }
  const r = await post(base, "/auth/recuperar", { email: "a@gmail.com" }, ip);
  assert.equal(r.status, 429);
});

test("registro: la sexta petición por hora desde una IP responde 429", async () => {
  const ip = "10.4.0.1";
  for (let i = 0; i < 5; i++) {
    const r = await post(base, "/auth/register", { nombre: "A", email: "x" }, ip); // 400 por validación
    assert.equal(r.status, 400);
  }
  const r = await post(base, "/auth/register", { nombre: "A", email: "x" }, ip);
  assert.equal(r.status, 429);
});

test("soloFallos: las respuestas exitosas no consumen cupo", async () => {
  const limite = crearLimitador({
    minutos: 1,
    limite: 2,
    clave: () => "fija",
    soloFallos: true,
  });
  const { s, url } = await levantar((app) => {
    app.post("/ok", limite, (req, res) => res.json({ ok: true }));
    app.post("/mal", limite, (req, res) => res.status(401).json({ error: "no" }));
  });
  try {
    for (let i = 0; i < 5; i++) assert.equal((await post(url, "/ok", {})).status, 200);
    assert.equal((await post(url, "/mal", {})).status, 401);
    assert.equal((await post(url, "/mal", {})).status, 401);
    assert.equal((await post(url, "/mal", {})).status, 429);
  } finally {
    s.close();
  }
});
