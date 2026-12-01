const { test, expect } = require("@playwright/test");

const BASE_URL = "http://localhost:4000";

test.describe.serial("QA Backend - Modulo Usuarios y Perfil (PickyRentCar)", () => {
  
  const emailCliente = `qa_perfil_${Date.now()}@test.com`;
  const passwordValida = "Password123";

  
  const ADMIN_EMAIL = process.env.QA_ADMIN_EMAIL || "alexisqc08@gmail.com";
  const ADMIN_PASSWORD = process.env.QA_ADMIN_PASSWORD || "Alex12345";

  let tokenCliente = "";
  let clienteId = "";
  let tokenAdmin = "";

  test("1. Preparación: registra cliente y obtiene tokens de cliente y admin", async ({ request }) => {
    const resReg = await request.post(`${BASE_URL}/auth/register`, {
      data: {
        nombre: "Cliente Perfil QA",
        email: emailCliente,
        password: passwordValida,
      },
    });
    expect([200, 201]).toContain(resReg.status());

    const resLogin = await request.post(`${BASE_URL}/auth/login`, {
      data: { email: emailCliente, password: passwordValida },
    });
    expect(resLogin.status()).toBe(200);
    const bodyCliente = await resLogin.json();
    tokenCliente = bodyCliente.token;
    clienteId = bodyCliente.usuario.id;
    expect(tokenCliente).toBeTruthy();
    expect(clienteId).toBeTruthy();

    const resAdmin = await request.post(`${BASE_URL}/auth/login`, {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    if (resAdmin.status() === 200) {
      const bodyAdmin = await resAdmin.json();
      if (bodyAdmin.usuario?.rol === "admin") {
        tokenAdmin = bodyAdmin.token;
      }
    }
  });

  test("2. GET /perfil bloquea sin token (401) y responde 200 al cliente", async ({ request }) => {
    const sinToken = await request.get(`${BASE_URL}/perfil`);
    expect(sinToken.status()).toBe(401);

    const res = await request.get(`${BASE_URL}/perfil`, {
      headers: { Authorization: `Bearer ${tokenCliente}` },
    });
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.usuario.email).toBe(emailCliente.toLowerCase());
    expect(body.usuario.rol).toBe("cliente");
    expect(JSON.stringify(body)).not.toContain(passwordValida);
  });

  test("3. PUT /perfil rechaza cuerpo vacío, nombre corto y teléfono inválido (400)", async ({ request }) => {
    const headers = { Authorization: `Bearer ${tokenCliente}` };

    const resVacio = await request.put(`${BASE_URL}/perfil`, {
      headers,
      data: {},
    });
    expect(resVacio.status()).toBe(400);

    const resNombreCorto = await request.put(`${BASE_URL}/perfil`, {
      headers,
      data: { nombre: "A" },
    });
    expect(resNombreCorto.status()).toBe(400);

    const resTelInvalido = await request.put(`${BASE_URL}/perfil`, {
      headers,
      data: { telefono: "123-abc" },
    });
    expect(resTelInvalido.status()).toBe(400);
  });

  test("4. PUT /perfil actualiza nombre y telefono e ignora intento de cambiar rol o email", async ({ request }) => {
    const res = await request.put(`${BASE_URL}/perfil`, {
      headers: { Authorization: `Bearer ${tokenCliente}` },
      data: {
        nombre: "  Alexis  ",
        telefono: "+1 809-555-1234",
        rol: "admin",
        email: "Alexisqc008@gmail.com",
      },
    });
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.usuario.nombre).toBe("Alexis Perfil Editado");
    expect(body.usuario.telefono).toBe("+1 809-555-1234");
    expect(body.usuario.rol).toBe("cliente");
    expect(body.usuario.email).toBe(emailCliente.toLowerCase());
  });

  test("5. PUT /perfil permite borrar el telefono enviando null", async ({ request }) => {
    const res = await request.put(`${BASE_URL}/perfil`, {
      headers: { Authorization: `Bearer ${tokenCliente}` },
      data: { telefono: null },
    });
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.usuario.telefono).toBeNull();
  });

  test("6. GET /usuarios y GET /usuarios/:id bloquean sin token (401) y a clientes (403)", async ({ request }) => {
    const sinToken = await request.get(`${BASE_URL}/usuarios`);
    expect(sinToken.status()).toBe(401);

    const clienteLista = await request.get(`${BASE_URL}/usuarios`, {
      headers: { Authorization: `Bearer ${tokenCliente}` },
    });
    expect(clienteLista.status()).toBe(403);

    const clienteDetalle = await request.get(`${BASE_URL}/usuarios/${clienteId}`, {
      headers: { Authorization: `Bearer ${tokenCliente}` },
    });
    expect(clienteDetalle.status()).toBe(403);
  });

  test("7. /perfil bloquea al rol admin con 403 (ruta soloCliente)", async ({ request }) => {
    test.skip(!tokenAdmin, "No hay cuenta admin disponible para esta prueba");

    const resGet = await request.get(`${BASE_URL}/perfil`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(resGet.status()).toBe(403);

    const resPut = await request.put(`${BASE_URL}/perfil`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
      data: { nombre: "Admin Intento" },
    });
    expect(resPut.status()).toBe(403);
  });

  test("8. GET /usuarios responde 200 al admin con arreglo de usuarios", async ({ request }) => {
    test.skip(!tokenAdmin, "No hay cuenta admin disponible para esta prueba");

    const res = await request.get(`${BASE_URL}/usuarios`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(Array.isArray(body.usuarios)).toBe(true);
    expect(JSON.stringify(body)).not.toContain("password");
  });

  test("9. GET /usuarios/:id valida formato UUID (400) y oculta clientes no asociados (404)", async ({ request }) => {
    test.skip(!tokenAdmin, "No hay cuenta admin disponible para esta prueba");

    const resInvalido = await request.get(`${BASE_URL}/usuarios/no-es-un-uuid`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(resInvalido.status()).toBe(400);

    const resNoAsociado = await request.get(`${BASE_URL}/usuarios/${clienteId}`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(resNoAsociado.status()).toBe(404);
  });
});