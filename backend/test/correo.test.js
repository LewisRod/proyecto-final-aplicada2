import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";

import { correoConfigurado, enviarCorreo, separarRemitente } from "../src/lib/correo.js";

const VARIABLES = ["BREVO_API_KEY", "SMTP_USER", "SMTP_PASS", "CORREO_REMITENTE"];
let copia;

beforeEach(() => {
  copia = Object.fromEntries(VARIABLES.map((v) => [v, process.env[v]]));
  for (const v of VARIABLES) delete process.env[v];
});

afterEach(() => {
  for (const v of VARIABLES) {
    if (copia[v] === undefined) delete process.env[v];
    else process.env[v] = copia[v];
  }
  mock.restoreAll();
});

test("separa nombre y correo del remitente", () => {
  assert.deepEqual(separarRemitente("PickyRentCar <hola@picky.com>"), { name: "PickyRentCar", email: "hola@picky.com" });
  assert.deepEqual(separarRemitente('"Picky Rent" <hola@picky.com>'), { name: "Picky Rent", email: "hola@picky.com" });
  assert.deepEqual(separarRemitente("hola@picky.com"), { email: "hola@picky.com" });
});

test("sin clave API ni SMTP el correo no está configurado", async () => {
  assert.equal(correoConfigurado(), false);
  await assert.rejects(enviarCorreo({ para: "a@b.com", asunto: "x", texto: "x" }), /no está configurado/);
});

test("con BREVO_API_KEY envía por la API HTTPS de Brevo", async () => {
  process.env.BREVO_API_KEY = "clave-prueba";
  process.env.CORREO_REMITENTE = "PickyRentCar <hola@picky.com>";
  const fetch = mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ messageId: "1" }), { status: 201 }));

  assert.equal(correoConfigurado(), true);
  await enviarCorreo({ para: "ana@gmail.com", asunto: "Hola", texto: "texto", html: "<p>html</p>" });

  assert.equal(fetch.mock.callCount(), 1);
  const [url, opciones] = fetch.mock.calls[0].arguments;
  assert.equal(url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(opciones.method, "POST");
  assert.equal(opciones.headers["api-key"], "clave-prueba");
  assert.deepEqual(JSON.parse(opciones.body), {
    sender: { name: "PickyRentCar", email: "hola@picky.com" },
    to: [{ email: "ana@gmail.com" }],
    subject: "Hola",
    textContent: "texto",
    htmlContent: "<p>html</p>",
  });
});

test("si Brevo rechaza el envío lanza un error con su mensaje", async () => {
  process.env.BREVO_API_KEY = "clave-mala";
  mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ message: "Key not found" }), { status: 401 }));

  await assert.rejects(
    enviarCorreo({ para: "ana@gmail.com", asunto: "x", texto: "x", html: "x" }),
    /Brevo respondió 401: Key not found/,
  );
});
