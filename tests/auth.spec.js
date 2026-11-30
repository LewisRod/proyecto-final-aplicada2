const { test, expect } = require("@playwright/test");

const BASE_URL = "http://localhost:4000";

test.describe.serial("QA Backend - Módulo Auth (PickyRentCar)", () => {
  const emailUnico = `qa_${Date.now()}@test.com`;
  const passwordValida = "Password123";
  let token = "";

  test("1. GET /health responde ok", async ({ request }) => {
    const res = await request.get(`${BASE_URL}/health`);
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  test("2. POST /auth/register rechaza nombre corto y contraseña débil", async ({ request }) => {
    const resNombre = await request.post(`${BASE_URL}/auth/register`, {
      data: { nombre: "A", email: emailUnico, password: passwordValida },
    });
    expect(resNombre.status()).toBe(400);

    const resPass = await request.post(`${BASE_URL}/auth/register`, {
      data: { nombre: "Usuario QA", email: emailUnico, password: "debil" },
    });
    expect(resPass.status()).toBe(400);
  });

  test("3. POST /auth/register registra un cliente válido sin exponer contraseña", async ({ request }) => {
    const res = await request.post(`${BASE_URL}/auth/register`, {
      data: {
        nombre: "Usuario QA",
        email: emailUnico.toUpperCase(),
        password: passwordValida,
      },
    });

    expect([200, 201]).toContain(res.status());
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain(passwordValida);
  });

  test("4. POST /auth/register rechaza correo duplicado con 409", async ({ request }) => {
    const res = await request.post(`${BASE_URL}/auth/register`, {
      data: {
        nombre: "Usuario Duplicado",
        email: emailUnico,
        password: passwordValida,
      },
    });

    expect(res.status()).toBe(409);
  });

  test("5. POST /auth/login valida contraseña y devuelve token JWT", async ({ request }) => {
    const resVacio = await request.post(`${BASE_URL}/auth/login`, {
      data: { email: emailUnico, password: "" },
    });
    expect(resVacio.status()).toBe(400);

    const resOk = await request.post(`${BASE_URL}/auth/login`, {
      data: { email: emailUnico, password: passwordValida },
    });
    expect(resOk.status()).toBe(200);

    const body = await resOk.json();
    token = body.token || body.accessToken || body.data?.token;
    expect(token).toBeTruthy();
  });

  test("6. GET /auth/session bloquea accesos sin token o mal formados", async ({ request }) => {
    const sinToken = await request.get(`${BASE_URL}/auth/session`);
    expect(sinToken.status()).toBe(401);

    const sinBearer = await request.get(`${BASE_URL}/auth/session`, {
      headers: { Authorization: token },
    });
    expect(sinBearer.status()).toBe(401);

    const tokenFalso = await request.get(`${BASE_URL}/auth/session`, {
      headers: { Authorization: "Bearer token.invalido.123" },
    });
    expect(tokenFalso.status()).toBe(401);
  });

  test("7. GET /auth/session responde 200 con token válido", async ({ request }) => {
    const res = await request.get(`${BASE_URL}/auth/session`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status()).toBe(200);
  });

  test("8. Ruta inexistente responde 404", async ({ request }) => {
    const res = await request.get(`${BASE_URL}/ruta-que-no-existe`);
    expect(res.status()).toBe(404);
  });

  test("9. POST /auth/register no debe permitir registrarse como admin", async ({ request }) => {
    const res = await request.post(`${BASE_URL}/auth/register`, {
      data: {
        nombre: "Intento Admin",
        email: `admin_${Date.now()}@test.com`,
        password: passwordValida,
        rol: "admin",
      },
    });

    const body = await res.json();
    const rolAsignado = body.rol || body.usuario?.rol || body.user?.rol || body.data?.rol;
    expect(rolAsignado).not.toBe("admin");
  });
});