import crypto from "node:crypto";

import { Prisma } from "@prisma/client";
import prisma from "../db.js";
import { ejecutarTransaccion, errorPeticion } from "../utils/transacciones.js";
import {
  CANCELABLES_ADMIN,
  CANCELABLES_CLIENTE,
  SIGUIENTE_ESTADO,
  fechaDia,
  fechaLegible,
  hoyRD,
  nuevoPlazoPago,
  vencerReservasPorPagar,
} from "../utils/reservas.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Seleccionar solo los datos necesarios: nunca contraseñas ni datos bancarios.
const relacionesReserva = {
  vehiculo: {
    select: {
      id: true,
      nombre: true,
      plate: true,
      brand: true,
      model: true,
      year: true,
      color: true,
      seats: true,
      transmission: true,
      fuelType: true,
      category: true,
      imageUrls: true,
    },
  },
  cliente: {
    select: { id: true, nombre: true, email: true, telefono: true },
  },
  // Pagos de la reserva, el más reciente primero (estado del pago en las listas).
  pagos: {
    select: {
      id: true,
      monto: true,
      metodoPago: true,
      estado: true,
      referencia: true,
      notas: true,
      comprobantePath: true,
      motivoRechazo: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: "desc" },
  },
};

const convertirFecha = (valor) => {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor) || valor.startsWith("0000-")) {
    return null;
  }
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  // Evitar que JavaScript convierta, por ejemplo, 30 de febrero en marzo.
  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) {
    return null;
  }
  return fecha;
};

const validarId = (id) => {
  if (typeof id !== "string" || !UUID_REGEX.test(id)) {
    throw errorPeticion(400, "ID inválido: debe ser un UUID");
  }
};

const validarTextoOpcional = (valor, campo, maximo) => {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== "string" || valor.trim().length > maximo) {
    throw errorPeticion(400, `${campo} debe ser un texto de hasta ${maximo} caracteres`);
  }
  return valor.trim() || null;
};

const verificarDisponibilidad = async (tx, vehicleId, inicio, fin, excluirId) => {
  // Mismos límites inclusivos que el catálogo y reservations_no_overlap.
  const solapada = await tx.reserva.findFirst({
    where: {
      vehicleId,
      ...(excluirId && { id: { not: excluirId } }),
      status: { notIn: ["cancelada", "finalizada"] },
      startDate: { lte: fin },
      endDate: { gte: inicio },
    },
    select: { id: true },
  });
  if (solapada) {
    throw errorPeticion(409, "El vehículo no está disponible en las fechas solicitadas");
  }
};

// Sin caracteres que se confunden al leerlos o dictarlos (0/O, 1/I/L).
const ALFABETO_NUMERO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const LARGO_NUMERO = 6;

/**
 * Código de reserva aleatorio, p. ej. PKR-7K3QX9 (31^6 ≈ 887 millones de
 * combinaciones). No revela cuántas reservas hay. Si coincide con uno existente,
 * el índice único lo rechaza y ejecutarTransaccion reintenta con otro.
 */
export const generarNumero = () => {
  let codigo = "";
  for (let i = 0; i < LARGO_NUMERO; i++) {
    codigo += ALFABETO_NUMERO[crypto.randomInt(ALFABETO_NUMERO.length)];
  }
  return `PKR-${codigo}`;
};

export const crearReserva = async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw errorPeticion(400, "Debes enviar los datos de la reserva");
  }

  const { vehiculoId, fechaInicio, fechaFin } = body;
  validarId(vehiculoId);
  const inicio = convertirFecha(fechaInicio);
  const fin = convertirFecha(fechaFin);
  if (!inicio || !fin) {
    throw errorPeticion(400, "Las fechas deben ser válidas y tener formato AAAA-MM-DD");
  }
  if (inicio >= fin) {
    throw errorPeticion(400, "La fecha de inicio debe ser anterior a la fecha de fin");
  }
  const ubicacion = validarTextoOpcional(body.ubicacion, "ubicacion", 300);
  const notas = validarTextoOpcional(body.notas, "notas", 2000);
  const dias = (fin - inicio) / (24 * 60 * 60 * 1000);

  // Fuera de la transacción: si esta falla (p. ej. 409), el vencimiento se conserva.
  await vencerReservasPorPagar(prisma);
  const reserva = await ejecutarTransaccion(async (tx) => {
    const cliente = await tx.usuario.findUnique({
      where: { id: req.usuario.id },
      select: { id: true, nombre: true, email: true, telefono: true, rol: true },
    });
    if (!cliente) throw errorPeticion(401, "El usuario ya no existe");
    if (cliente.rol !== "cliente") throw errorPeticion(403, "Solo los clientes pueden reservar");

    const vehiculo = await tx.vehiculo.findFirst({ where: { id: vehiculoId, deletedAt: null } });
    if (!vehiculo) throw errorPeticion(404, "Vehículo no encontrado");
    if (vehiculo.status !== "available" || !vehiculo.createdById) {
      throw errorPeticion(409, "El vehículo no está habilitado para alquiler");
    }
    if (vehiculo.dailyPrice.lte(0)) {
      throw errorPeticion(409, "El vehículo no tiene un precio diario válido");
    }

    await verificarDisponibilidad(tx, vehiculoId, inicio, fin);
    const total = vehiculo.dailyPrice.mul(dias);
    if (total.gt(new Prisma.Decimal("99999999.99"))) {
      throw errorPeticion(400, "El total de la reserva supera el monto permitido");
    }

    return tx.reserva.create({
      data: {
        numero: generarNumero(),
        vehicleId: vehiculoId,
        clientId: cliente.id,
        clientName: cliente.nombre,
        clientEmail: cliente.email,
        clientPhone: cliente.telefono,
        startDate: inicio,
        endDate: fin,
        days: dias,
        dailyPrice: vehiculo.dailyPrice,
        totalPrice: total,
        status: "pendiente",
        location: ubicacion,
        notes: notas,
      },
      include: relacionesReserva,
    });
  });

  res.status(201).json(reserva);
};

export const listarMisReservas = async (req, res) => {
  await vencerReservasPorPagar(prisma);
  const reservas = await prisma.reserva.findMany({
    where: { clientId: req.usuario.id },
    include: relacionesReserva,
    orderBy: { createdAt: "desc" },
  });
  res.json(reservas);
};

export const obtenerMiReserva = async (req, res) => {
  validarId(req.params.id);
  await vencerReservasPorPagar(prisma);
  const reserva = await prisma.reserva.findFirst({
    where: { id: req.params.id, clientId: req.usuario.id },
    include: relacionesReserva,
  });
  if (!reserva) throw errorPeticion(404, "Reserva no encontrada");
  res.json(reserva);
};

export const listarReservas = async (req, res) => {
  await vencerReservasPorPagar(prisma);
  const reservas = await prisma.reserva.findMany({
    where: { vehiculo: { createdById: req.usuario.id } },
    include: relacionesReserva,
    orderBy: { createdAt: "desc" },
  });
  res.json(reservas);
};

export const obtenerReserva = async (req, res) => {
  validarId(req.params.id);
  await vencerReservasPorPagar(prisma);
  const reserva = await prisma.reserva.findFirst({
    where: { id: req.params.id, vehiculo: { createdById: req.usuario.id } },
    include: relacionesReserva,
  });
  if (!reserva) throw errorPeticion(404, "Reserva no encontrada");
  res.json(reserva);
};

// Paso necesario antes de que el cliente pueda reportar el pago existente.
export const aceptarReserva = async (req, res) => {
  validarId(req.params.id);
  await vencerReservasPorPagar(prisma);
  const reserva = await ejecutarTransaccion(async (tx) => {
    const actual = await tx.reserva.findFirst({
      where: { id: req.params.id, vehiculo: { createdById: req.usuario.id } },
      include: { vehiculo: true },
    });
    if (!actual) throw errorPeticion(404, "Reserva no encontrada");
    if (actual.status !== "pendiente") {
      throw errorPeticion(409, "Solo se puede aceptar una reserva pendiente");
    }
    if (actual.vehiculo.status !== "available") {
      throw errorPeticion(409, "El vehículo no está habilitado para alquiler");
    }

    await verificarDisponibilidad(tx, actual.vehicleId, actual.startDate, actual.endDate, actual.id);
    return tx.reserva.update({
      where: { id: actual.id },
      data: {
        status: "pendiente_pago",
        paymentDueAt: nuevoPlazoPago(),
      },
      include: relacionesReserva,
    });
  });
  res.json(reserva);
};

/**
 * Cancela una reserva y marca como fallidos sus pagos en revisión, para que
 * no queden pendientes de una reserva que ya no existe. Un pago ya completado
 * se conserva (la devolución se gestiona fuera de la app).
 */
const cancelar = async (tx, actual, permitidos, quien) => {
  if (!permitidos.includes(actual.status)) {
    throw errorPeticion(409, `No se puede cancelar una reserva en estado ${actual.status}`);
  }
  await tx.pago.updateMany({
    where: { reservationId: actual.id, estado: "pendiente" },
    data: { estado: "fallido", motivoRechazo: `Reserva cancelada por ${quien}` },
  });
  return tx.reserva.update({
    where: { id: actual.id },
    data: { status: "cancelada" },
    include: relacionesReserva,
  });
};

/** PUT /reservas/:id/cancelar (admin dueño del vehículo) */
export const cancelarReserva = async (req, res) => {
  validarId(req.params.id);
  const reserva = await ejecutarTransaccion(async (tx) => {
    const actual = await tx.reserva.findFirst({
      where: { id: req.params.id, vehiculo: { createdById: req.usuario.id } },
    });
    if (!actual) throw errorPeticion(404, "Reserva no encontrada");
    return cancelar(tx, actual, CANCELABLES_ADMIN, "el administrador");
  });
  res.json(reserva);
};

/** PUT /reservas/mis-reservas/:id/cancelar (cliente dueño de la reserva) */
export const cancelarMiReserva = async (req, res) => {
  validarId(req.params.id);
  const reserva = await ejecutarTransaccion(async (tx) => {
    const actual = await tx.reserva.findFirst({
      where: { id: req.params.id, clientId: req.usuario.id },
    });
    if (!actual) throw errorPeticion(404, "Reserva no encontrada");
    if (actual.status === "confirmada") {
      throw errorPeticion(409, "La reserva ya está pagada: contacta a la empresa para cancelarla");
    }
    return cancelar(tx, actual, CANCELABLES_CLIENTE, "el cliente");
  });
  res.json(reserva);
};

/** PUT /reservas/:id/entregar (confirmada → activa) y /finalizar (activa → finalizada) */
const avanzar = (paso) => async (req, res) => {
  validarId(req.params.id);
  const { desde, hacia, error } = SIGUIENTE_ESTADO[paso];
  const reserva = await ejecutarTransaccion(async (tx) => {
    const actual = await tx.reserva.findFirst({
      where: { id: req.params.id, vehiculo: { createdById: req.usuario.id } },
    });
    if (!actual) throw errorPeticion(404, "Reserva no encontrada");
    if (actual.status !== desde) throw errorPeticion(409, error);
    if (paso === "entregar") {
      const recogida = fechaDia(actual.startDate);
      if (recogida > hoyRD()) {
        throw errorPeticion(409, `Se puede entregar desde el ${fechaLegible(recogida)}, el día de recogida`);
      }
    }
    // El estado del vehículo sigue a la renta: entregado = en uso; al
    // finalizar vuelve a disponible (si nadie lo cambió a mantenimiento).
    if (paso === "entregar") {
      await tx.vehiculo.update({ where: { id: actual.vehicleId }, data: { status: "in_use" } });
    } else {
      await tx.vehiculo.updateMany({
        where: { id: actual.vehicleId, status: "in_use" },
        data: { status: "available" },
      });
    }
    return tx.reserva.update({
      where: { id: actual.id },
      data: { status: hacia },
      include: relacionesReserva,
    });
  });
  res.json(reserva);
};

export const entregarReserva = avanzar("entregar");
export const finalizarReserva = avanzar("finalizar");
