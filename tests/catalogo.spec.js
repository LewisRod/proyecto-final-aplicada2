const { test, expect } = require("@playwright/test");

const urlBase = "http://localhost:4000";


test.describe.serial("Pruebas del modulo de vehiculos (catalogo)", () => {
  
  const correoCliente = `cliente_cat_${Date.now()}@test.com`;
  const passCliente = "Password123";

  const correoAdmin = "alexisqc08@gmail.com";
  const passAdmin = "Alex12345";

  const placaInicial = `qa-${String(Date.now()).slice(-6)}`;
  const placaNueva = `ed-${String(Date.now()).slice(-6)}`;

  let tokenAdmin = "";
  let tokenCliente = "";
  let idVehiculo = "";

  test("1. Login de admin y registro de un cliente de prueba", async ({ request }) => {
    
    const resAdmin = await request.post(`${urlBase}/auth/login`, {
      data: {
        email: correoAdmin,
        password: passAdmin,
      },
    });
    expect(resAdmin.status()).toBe(200);

    const datosAdmin = await resAdmin.json();
    expect(datosAdmin.usuario.rol).toBe("admin");
    tokenAdmin = datosAdmin.token;

    
    const resRegistro = await request.post(`${urlBase}/auth/register`, {
      data: {
        nombre: "Cliente Prueba",
        email: correoCliente,
        password: passCliente,
      },
    });
    expect([200, 201]).toContain(resRegistro.status());

    
    const resLogin = await request.post(`${urlBase}/auth/login`, {
      data: {
        email: correoCliente,
        password: passCliente,
      },
    });
    expect(resLogin.status()).toBe(200);

    const datosCliente = await resLogin.json();
    tokenCliente = datosCliente.token;
  });

  test("2. No deja entrar a /vehiculos sin token (401)", async ({ request }) => {
    const resGet = await request.get(`${urlBase}/vehiculos`);
    expect(resGet.status()).toBe(401);

    const resPost = await request.post(`${urlBase}/vehiculos`, {
      data: {
        plate: "SIN-001",
        brand: "Kia",
        model: "Rio",
        year: 2023,
        dailyPrice: 40,
      },
    });
    expect(resPost.status()).toBe(401);
  });

  test("3. Un cliente no puede crear, editar ni borrar vehiculos (403)", async ({ request }) => {
    const headersCliente = { Authorization: `Bearer ${tokenCliente}` };
    const idFalso = "00000000-0000-0000-0000-000000000000";

    const resPost = await request.post(`${urlBase}/vehiculos`, {
      headers: headersCliente,
      data: {
        plate: placaInicial,
        brand: "Honda",
        model: "Civic",
        year: 2024,
        dailyPrice: 50,
      },
    });
    expect(resPost.status()).toBe(403);

    const resPut = await request.put(`${urlBase}/vehiculos/${idFalso}`, {
      headers: headersCliente,
      data: { color: "Rojo" },
    });
    expect(resPut.status()).toBe(403);

    const resDelete = await request.delete(`${urlBase}/vehiculos/${idFalso}`, {
      headers: headersCliente,
    });
    expect(resDelete.status()).toBe(403);
  });

  test("4. Valida campos vacios o incorrectos al crear (400)", async ({ request }) => {
    const headersAdmin = { Authorization: `Bearer ${tokenAdmin}` };

    
    const resVacio = await request.post(`${urlBase}/vehiculos`, {
      headers: headersAdmin,
      data: {},
    });
    expect(resVacio.status()).toBe(400);

   
    const resMalo = await request.post(`${urlBase}/vehiculos`, {
      headers: headersAdmin,
      data: {
        plate: placaInicial,
        brand: "Toyota",
        model: "Yaris",
        year: 1980,
        seats: 25,
        dailyPrice: 0,
        imageUrls: "no-es-arreglo",
      },
    });
    expect(resMalo.status()).toBe(400);
  });

  test("5. Crea un vehiculo (201) y rechaza si repiten la placa (409)", async ({ request }) => {
    const headersAdmin = { Authorization: `Bearer ${tokenAdmin}` };

    const resCrear = await request.post(`${urlBase}/vehiculos`, {
      headers: headersAdmin,
      data: {
        plate: placaInicial,
        brand: "Toyota",
        model: "Corolla",
        year: 2024,
        color: "Blanco",
        seats: 5,
        transmission: "Automatica",
        fuelType: "Gasolina",
        category: "Sedan",
        dailyPrice: 55,
        imageUrls: ["https://ejemplo.com/corolla.jpg"],
      },
    });
    expect(resCrear.status()).toBe(201);

    const vehiculo = await resCrear.json();
    idVehiculo = vehiculo.id;
    expect(idVehiculo).toBeTruthy();

    
    expect(vehiculo.plate).toBe(placaInicial.toUpperCase());
    expect(Number(vehiculo.dailyPrice)).toBe(55);

    
    const resRepetida = await request.post(`${urlBase}/vehiculos`, {
      headers: headersAdmin,
      data: {
        plate: placaInicial,
        brand: "Toyota",
        model: "Corolla",
        year: 2024,
        dailyPrice: 55,
      },
    });
    expect(resRepetida.status()).toBe(409);
  });

  test("6. Lista vehiculos, busca por id y valida ids malos", async ({ request }) => {
    const headersAdmin = { Authorization: `Bearer ${tokenAdmin}` };

    // Listado general
    const resLista = await request.get(`${urlBase}/vehiculos`, {
      headers: headersAdmin,
    });
    expect(resLista.status()).toBe(200);

    const lista = await resLista.json();
    expect(Array.isArray(lista)).toBe(true);
    expect(lista.some((carro) => carro.id === idVehiculo)).toBe(true);

    
    const resDetalle = await request.get(`${urlBase}/vehiculos/${idVehiculo}`, {
      headers: headersAdmin,
    });
    expect(resDetalle.status()).toBe(200);

    const detalle = await resDetalle.json();
    expect(detalle.id).toBe(idVehiculo);
    expect(detalle.brand).toBe("Toyota");

    // Id que no cumple formato UUID -> 400
    const resIdMalo = await request.get(`${urlBase}/vehiculos/123`, {
      headers: headersAdmin,
    });
    expect(resIdMalo.status()).toBe(400);

    
    const resNoExiste = await request.get(
      `${urlBase}/vehiculos/00000000-0000-0000-0000-000000000000`,
      { headers: headersAdmin }
    );
    expect(resNoExiste.status()).toBe(404);
  });

  test("7. Edita el vehiculo parcialmente y valida errores en PUT", async ({ request }) => {
    const headersAdmin = { Authorization: `Bearer ${tokenAdmin}` };

    // Body vacio -> 400
    const resVacio = await request.put(`${urlBase}/vehiculos/${idVehiculo}`, {
      headers: headersAdmin,
      data: {},
    });
    expect(resVacio.status()).toBe(400);

    
    const resStatusMalo = await request.put(`${urlBase}/vehiculos/${idVehiculo}`, {
      headers: headersAdmin,
      data: { status: "volando" },
    });
    expect(resStatusMalo.status()).toBe(400);

    
    const resEdit = await request.put(`${urlBase}/vehiculos/${idVehiculo}`, {
      headers: headersAdmin,
      data: {
        plate: placaNueva,
        color: "Negro",
        dailyPrice: 65,
      },
    });
    expect(resEdit.status()).toBe(200);

    const editado = await resEdit.json();
    expect(editado.plate).toBe(placaNueva.toUpperCase());
    expect(editado.color).toBe("Negro");
    expect(Number(editado.dailyPrice)).toBe(65);
  });

  test("8. Elimina el vehiculo y confirma que ya no existe", async ({ request }) => {
    const headersAdmin = { Authorization: `Bearer ${tokenAdmin}` };

    
    const resIdMalo = await request.delete(`${urlBase}/vehiculos/123`, {
      headers: headersAdmin,
    });
    expect(resIdMalo.status()).toBe(400);

    
    const resBorrar = await request.delete(`${urlBase}/vehiculos/${idVehiculo}`, {
      headers: headersAdmin,
    });
    expect(resBorrar.status()).toBe(200);

    const respuesta = await resBorrar.json();
    expect(respuesta.desactivado).toBe(false);

    
    const resBuscar = await request.get(`${urlBase}/vehiculos/${idVehiculo}`, {
      headers: headersAdmin,
    });
    expect(resBuscar.status()).toBe(404);
  });
});