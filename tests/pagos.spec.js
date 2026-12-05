import { test, expect } from "@playwright/test";

const urlBase = "http://localhost:4000";
const correoAdmin = "alexisqc08@gmail.com";
const passAdmin = "Alex12345";
const passCliente = "Password123";
const uuidFalso = "00000000-0000-0000-0000-000000000000";

test.describe.serial("Modulo de Pagos", () => {
  let tokenAdmin = "";

  let tokenCliente1 = "";

  let tokenCliente2 = "";

  let vehiculoId = "";

  let reservaId = "";

  let pagoId1 = "";
  
  let pagoId2 = "";

  test.beforeAll(async ({ request }) => {
    const sufijo = Date.now();

    const resAdmin = await request.post(`${urlBase}/auth/login`, {
      data: {
        email: correoAdmin,
        password: passAdmin,
      },
    });
    expect(resAdmin.status(), await resAdmin.text()).toBe(200);
    const datosAdmin = await resAdmin.json();
    tokenAdmin = datosAdmin.token;

    const correoCliente1 = `cliente1_${sufijo}@test.com`;
    await request.post(`${urlBase}/auth/register`, {
      data: {
        nombre: "Cliente Uno",
        email: correoCliente1,
        password: passCliente,
        telefono: "8095550001",
      },
    });
    const loginC1 = await request.post(`${urlBase}/auth/login`, {
      data: {
        email: correoCliente1,
        password: passCliente,
      },
    });
    expect(loginC1.status(), await loginC1.text()).toBe(200);
    tokenCliente1 = (await loginC1.json()).token;

    const correoCliente2 = `cliente2_${sufijo}@test.com`;
    await request.post(`${urlBase}/auth/register`, {
      data: {
        nombre: "Cliente Dos",
        email: correoCliente2,
        password: passCliente,
        telefono: "8095550002",
      },
    });
    const loginC2 = await request.post(`${urlBase}/auth/login`, {
      data: {
        email: correoCliente2,
        password: passCliente,
      },
    });
    expect(loginC2.status(), await loginC2.text()).toBe(200);
    tokenCliente2 = (await loginC2.json()).token;

    const headersAdmin = { Authorization: `Bearer ${tokenAdmin}` };
    const headersCliente1 = { Authorization: `Bearer ${tokenCliente1}` };

    const resVehiculo = await request.post(`${urlBase}/vehiculos`, {
      headers: headersAdmin,
      data: {
        nombre: "Toyota Corolla Test",
        plate: `PT${String(sufijo).slice(-5)}`,
        brand: "Toyota",
        model: "Corolla",
        year: 2024,
        color: "Blanco",
        seats: 5,
        transmission: "Automatica",
        fuelType: "Gasolina",
        category: "Sedan",
        dailyPrice: 2500,
      },
    });
    expect([200, 201], await resVehiculo.text()).toContain(resVehiculo.status());
    const datosVehiculo = await resVehiculo.json();
    vehiculoId = datosVehiculo.id ?? datosVehiculo.vehiculo?.id;

    const fechaInicio = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const fechaFin = new Date(Date.now() + 13 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const resReserva = await request.post(`${urlBase}/reservas`, {
      headers: headersCliente1,
      data: {
        vehiculoId,
        fechaInicio,
        fechaFin,
      },
    });
    expect([200, 201], await resReserva.text()).toContain(resReserva.status());
    const datosReserva = await resReserva.json();
    reservaId = datosReserva.id ?? datosReserva.reserva?.id;

    const estadoInicial = datosReserva.status ?? datosReserva.reserva?.status;
    if (estadoInicial !== "pendiente_pago") {
      const resAceptar = await request.put(`${urlBase}/reservas/${reservaId}/aceptar`, {
        headers: headersAdmin,
      });
      expect(resAceptar.status(), await resAceptar.text()).toBe(200);
    }
  });

  test("1. GET /pagos sin token devuelve 401", async ({ request }) => {
    const res = await request.get(`${urlBase}/pagos`);
    expect(res.status()).toBe(401);
  });

  test("2. GET /pagos con cliente devuelve 403", async ({ request }) => {
    const res = await request.get(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenCliente1}` },
    });
    expect(res.status()).toBe(403);
  });

  test("3. POST /pagos con admin devuelve 403", async ({ request }) => {
    const res = await request.post(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
      data: {
        reservationId: reservaId,
        metodoPago: "Transferencia",
      },
    });
    expect(res.status()).toBe(403);
  });

  test("4. POST /pagos sin campos obligatorios devuelve 400", async ({ request }) => {
    const res = await request.post(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenCliente1}` },
      data: {
        reservationId: reservaId,
      },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("Reserva y metodo de pago requeridos");
  });

  test("5. POST /pagos con reservationId invalido devuelve 400", async ({ request }) => {
    const res = await request.post(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenCliente1}` },
      data: {
        reservationId: "12345",
        metodoPago: "Transferencia",
      },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("ID inválido: debe ser un UUID");
  });

  test("6. POST /pagos con metodoPago invalido devuelve 400", async ({ request }) => {
    const res = await request.post(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenCliente1}` },
      data: {
        reservationId: reservaId,
        metodoPago: "Tarjeta",
      },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("Método de pago inválido");
  });

  test("7. POST /pagos con reserva inexistente devuelve 404", async ({ request }) => {
    const res = await request.post(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenCliente1}` },
      data: {
        reservationId: uuidFalso,
        metodoPago: "Efectivo",
      },
    });
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.error).toBe("Reserva no encontrada");
  });

  test("8. POST /pagos de otro cliente sobre reserva ajena devuelve 403", async ({ request }) => {
    const res = await request.post(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenCliente2}` },
      data: {
        reservationId: reservaId,
        metodoPago: "Transferencia",
      },
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.error).toBe("No tienes permiso para pagar esta reserva");
  });

  test("9. POST /pagos valido crea el pago en estado pendiente", async ({ request }) => {
    const res = await request.post(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenCliente1}` },
      data: {
        reservationId: reservaId,
        metodoPago: "Transferencia",
        referencia: "REF-001",
        notas: "Comprobante enviado",
      },
    });
    expect(res.status(), await res.text()).toBe(201);
    const pago = await res.json();
    expect(pago.id).toBeTruthy();
    expect(pago.estado).toBe("pendiente");
    expect(pago.reservationId).toBe(reservaId);
    pagoId1 = pago.id;
  });

  test("10. POST /pagos duplicado con pago pendiente devuelve 400", async ({ request }) => {
    const res = await request.post(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenCliente1}` },
      data: {
        reservationId: reservaId,
        metodoPago: "Efectivo",
      },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("La reserva ya tiene un pago pendiente");
  });

  test("11. GET /pagos con admin lista el pago registrado", async ({ request }) => {
    const res = await request.get(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(res.status()).toBe(200);
    const pagos = await res.json();
    expect(Array.isArray(pagos)).toBe(true);
    const encontrado = pagos.find((p) => p.id === pagoId1);
    expect(encontrado).toBeTruthy();
    expect(encontrado.reserva.cliente.email).toContain("cliente1_");
  });

  test("12. PUT /pagos/:id/rechazar sin motivo devuelve 400", async ({ request }) => {
    const res = await request.put(`${urlBase}/pagos/${pagoId1}/rechazar`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
      data: { motivoRechazo: "   " },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("El motivo del rechazo es requerido");
  });

  test("13. PUT /pagos/:id/rechazar cambia el estado a fallido", async ({ request }) => {
    const res = await request.put(`${urlBase}/pagos/${pagoId1}/rechazar`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
      data: { motivoRechazo: "Comprobante borroso" },
    });
    expect(res.status()).toBe(200);
    const pago = await res.json();
    expect(pago.estado).toBe("fallido");
    expect(pago.motivoRechazo).toBe("Comprobante borroso");
  });

  test("14. PUT /pagos/:id/confirmar sobre pago fallido devuelve 400", async ({ request }) => {
    const res = await request.put(`${urlBase}/pagos/${pagoId1}/confirmar`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("El pago no está pendiente");
  });

  test("15. Cliente registra segundo pago tras rechazo y admin lo confirma", async ({ request }) => {
    const resPago2 = await request.post(`${urlBase}/pagos`, {
      headers: { Authorization: `Bearer ${tokenCliente1}` },
      data: {
        reservationId: reservaId,
        metodoPago: "Efectivo",
        referencia: "REF-002",
      },
    });
    expect(resPago2.status(), await resPago2.text()).toBe(201);
    pagoId2 = (await resPago2.json()).id;

    const resConfirmar = await request.put(`${urlBase}/pagos/${pagoId2}/confirmar`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(resConfirmar.status(), await resConfirmar.text()).toBe(200);
    const body = await resConfirmar.json();
    expect(body.mensaje).toBe("Pago confirmado correctamente");
  });

  test("16. PUT /pagos/:id/confirmar sobre pago completado devuelve 400", async ({ request }) => {
    const res = await request.put(`${urlBase}/pagos/${pagoId2}/confirmar`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("El pago no está pendiente");
  });
});