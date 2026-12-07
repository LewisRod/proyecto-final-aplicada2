import prisma from "../db.js";
import { errorPeticion } from "../utils/transacciones.js";

// Datos del negocio del dueño de flota: el nombre de su empresa (sale en el
// catálogo) y la cuenta que sus clientes ven al pagar por transferencia.
const datosBancarios = {
  nombreEmpresa: true,
  banco: true,
  tipoCuenta: true,
  numeroCuenta: true,
  titularCuenta: true,
};

const CAMPOS = { nombreEmpresa: 100, banco: 80, titularCuenta: 120, numeroCuenta: 40 };
const TIPOS_CUENTA = ["Ahorros", "Corriente"];

/** GET /cuenta/banco (admin) */
export const obtenerDatosBancarios = async (req, res) => {
  const datos = await prisma.usuario.findUnique({
    where: { id: req.usuario.id },
    select: datosBancarios,
  });
  if (!datos) throw errorPeticion(404, "Usuario no encontrado");
  res.json(datos);
};

/** PUT /cuenta/banco (admin). Un campo vacío o null lo borra. */
export const actualizarDatosBancarios = async (req, res) => {
  const body = req.body ?? {};
  const data = {};
  for (const [campo, maximo] of Object.entries(CAMPOS)) {
    const valor = body[campo];
    if (valor === undefined) continue;
    if (valor !== null && (typeof valor !== "string" || valor.trim().length > maximo)) {
      throw errorPeticion(400, `${campo} debe ser un texto de hasta ${maximo} caracteres`);
    }
    data[campo] = valor?.trim() || null;
  }
  if (body.tipoCuenta !== undefined) {
    if (body.tipoCuenta !== null && body.tipoCuenta !== "" && !TIPOS_CUENTA.includes(body.tipoCuenta)) {
      throw errorPeticion(400, `tipoCuenta debe ser ${TIPOS_CUENTA.join(" o ")}`);
    }
    data.tipoCuenta = body.tipoCuenta || null;
  }
  if (Object.keys(data).length === 0) {
    throw errorPeticion(400, "No hay datos para actualizar");
  }
  const datos = await prisma.usuario.update({
    where: { id: req.usuario.id },
    data,
    select: datosBancarios,
  });
  res.json(datos);
};

/**
 * GET /reservas/mis-reservas/:id/datos-pago (cliente)
 * Datos bancarios del dueño del vehículo, solo para una reserva propia por pagar.
 */
export const datosPagoDeMiReserva = async (req, res) => {
  const { id } = req.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw errorPeticion(400, "ID inválido: debe ser un UUID");
  }
  const reserva = await prisma.reserva.findFirst({
    where: { id, clientId: req.usuario.id },
    select: { status: true, vehiculo: { select: { createdBy: { select: datosBancarios } } } },
  });
  if (!reserva) throw errorPeticion(404, "Reserva no encontrada");
  if (reserva.status !== "pendiente_pago") {
    throw errorPeticion(409, "La reserva no está pendiente de pago");
  }
  const dueno = reserva.vehiculo.createdBy;
  res.json({
    banco: dueno?.banco ?? null,
    tipoCuenta: dueno?.tipoCuenta ?? null,
    numeroCuenta: dueno?.numeroCuenta ?? null,
    titularCuenta: dueno?.titularCuenta ?? null,
  });
};
