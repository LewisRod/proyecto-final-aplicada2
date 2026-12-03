
const { test, expect } = require("@playwright/test");

const urlBase = process.env.API_URL || "http://localhost:3000";

test.describe.serial("QA Backend - Modulo Usuarios y Perfil (PickyRentCar)", () => {
  const emailCliente = `qa_perfil_${Date.now()}@test.com`;
  const passwordValida = "Password123";

  const ADMIN_EMAIL = process.env.QA_ADMIN_EMAIL;
  const ADMIN_PASSWORD = process.env.QA_ADMIN_PASSWORD;

  let tokenCliente = "";
  let clienteId = "";
  let tokenAdmin = "";

  test("1. Preparacion: registra cliente y obtiene tokens de cliente y admin", async ({ request }) => {
    const resReg = await request.post(`${urlBase}/auth/register`, {
      data: {
        nombre: "Cliente Perfil QA",
        email: emailCliente,
        password: passwordValida,
      },
    });

    expect([200, 201]).toContain(resReg.status());

    const resLogin = await request.post(`${urlBase}/auth/login`, {
      data: { email: emailCliente, password: passwordValida },
    });

    expect(resLogin.status()).toBe(200);

    const bodyCliente = await resLogin.json();
    tokenCliente = bodyCliente.token;
    clienteId = bodyCliente.usuario.id;

    expect(tokenCliente).toBeTruthy();
    expect(clienteId).toBeTruthy();

    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
      const resAdmin = await request.post(`${urlBase}/auth/login`, {
        data: {
          email: ADMIN_EMAIL,
          password: ADMIN_PASSWORD,
        },
      });

      if (resAdmin.status() === 200) {
        const bodyAdmin = await resAdmin.json();

        if (bodyAdmin.usuario?.rol === "admin") {
          tokenAdmin = bodyAdmin.token;
        }
      }
    }
  });

  test("2. GET /perfil bloquea sin token (401) y responde 200 al cliente", async ({ request }) => {
    const sinToken = await request.get(`${urlBase}/perfil`);
    expect(sinToken.status()).toBe(401);

    const res = await request.get(`${urlBase}/perfil`, {
      headers: { Authorization: `Bearer ${tokenCliente}` },
    });

    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.usuario.email).toBe(emailCliente.toLowerCase());
    expect(body.usuario.rol).toBe("cliente");
    expect(JSON.stringify(body)).not.toContain(passwordValida);
  });

  test("3. PUT /perfil rechaza cuerpo vacio, nombre corto y telefono invalido (400)", async ({ request }) => {
    const headers = { Authorization: `Bearer ${tokenCliente}` };

    const resVacio = await request.put(`${urlBase}/perfil`, {
      headers,
      data: {},
    });
    expect(resVacio.status()).toBe(400);

    const resNombreCorto = await request.put(`${urlBase}/perfil`, {
      headers,
      data: { nombre: "A" },
    });
    expect(resNombreCorto.status()).toBe(400);

    const resTelInvalido = await request.put(`${urlBase}/perfil`, {
      headers,
      data: { telefono: "123-abc" },
    });
    expect(resTelInvalido.status()).toBe(400);
  });

  test("4. PUT /perfil actualiza nombre y telefono e ignora intento de cambiar rol o email", async ({ request }) => {
    const res = await request.put(`${urlBase}/perfil`, {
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
    expect(body.usuario.nombre).toBe("Alexis");
    expect(body.usuario.telefono).toBe("+1 809-555-1234");
    expect(body.usuario.rol).toBe("cliente");
    expect(body.usuario.email).toBe(emailCliente.toLowerCase());
  });

  test("5. PUT /perfil permite borrar el telefono enviando null", async ({ request }) => {
    const res = await request.put(`${urlBase}/perfil`, {
      headers: { Authorization: `Bearer ${tokenCliente}` },
      data: { telefono: null },
    });

    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.usuario.telefono).toBeNull();
  });

  test("6. GET /usuarios y GET /usuarios/:id bloquean sin token y a clientes", async ({ request }) => {
    const sinToken = await request.get(`${urlBase}/usuarios`);
    expect(sinToken.status()).toBe(401);

    const clienteLista = await request.get(`${urlBase}/usuarios`, {
      headers: { Authorization: `Bearer ${tokenCliente}` },
    });
    expect(clienteLista.status()).toBe(403);

    const clienteDetalle = await request.get(`${urlBase}/usuarios/${clienteId}`, {
      headers: { Authorization: `Bearer ${tokenCliente}` },
    });
    expect(clienteDetalle.status()).toBe(403);
  });

  test("7. /perfil bloquea al rol admin con 403", async ({ request }) => {
    test.skip(!tokenAdmin, "No hay cuenta admin disponible para esta prueba");

    const resGet = await request.get(`${urlBase}/perfil`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(resGet.status()).toBe(403);

    const resPut = await request.put(`${urlBase}/perfil`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
      data: { nombre: "Admin Intento" },
    });
    expect(resPut.status()).toBe(403);
  });

  test("8. GET /usuarios responde 200 al admin con arreglo de usuarios", async ({ request }) => {
    test.skip(!tokenAdmin, "No hay cuenta admin disponible para esta prueba");

    const res = await request.get(`${urlBase}/usuarios`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });

    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(Array.isArray(body.usuarios)).toBe(true);
    expect(JSON.stringify(body)).not.toContain("password");
  });

  test("9. GET /usuarios/:id valida UUID (400) y oculta clientes no asociados (404)", async ({ request }) => {
    test.skip(!tokenAdmin, "No hay cuenta admin disponible para esta prueba");

    const resInvalido = await request.get(`${urlBase}/usuarios/no-es-un-uuid`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(resInvalido.status()).toBe(400);

    const resNoAsociado = await request.get(`${urlBase}/usuarios/${clienteId}`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(resNoAsociado.status()).toBe(404);
  });
});
