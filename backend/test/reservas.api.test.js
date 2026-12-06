import { describe, test, expect, jest } from "@jest/globals";
import request from "supertest";
import jwt from "jsonwebtoken";

// verificarToken consulta al usuario: se simula la base para no necesitarla.
jest.unstable_mockModule("../src/db.js", () => ({
  default: {
    usuario: {
      findUnique: jest.fn(async () => ({ rol: "cliente", passwordChangedAt: null })),
    },
  },
}));
const { default: app } = await import("../src/app.js");

// Un secreto local solo para generar el token de esta prueba.
process.env.JWT_SECRET = "secreto-exclusivo-para-pruebas";

describe("API de reservas", () => {
  test("GET /health responde que la API está funcionando", async () => {
    const respuesta = await request(app).get("/health");

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ ok: true });
  });

  test("POST /reservas rechaza una solicitud sin token", async () => {
    const respuesta = await request(app)
      .post("/reservas")
      .send({
        vehiculoId: "33333333-3333-4333-8333-333333333333",
        fechaInicio: "2027-01-10",
        fechaFin: "2027-01-14",
      });

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error).toBe("Token requerido");
  });

  test("POST /reservas rechaza fechas iguales aunque tenga un token válido", async () => {
    const token = jwt.sign(
      { id: "11111111-1111-4111-8111-111111111111", rol: "cliente" },
      process.env.JWT_SECRET,
      { expiresIn: "5m" },
    );

    const respuesta = await request(app)
      .post("/reservas")
      .set("Authorization", `Bearer ${token}`)
      .send({
        vehiculoId: "33333333-3333-4333-8333-333333333333",
        fechaInicio: "2027-01-10",
        fechaFin: "2027-01-10",
      });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error).toBe("La fecha de inicio debe ser anterior a la fecha de fin");
  });
});
