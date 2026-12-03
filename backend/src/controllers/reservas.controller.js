import { Prisma } from "@prisma/client";
import prisma from "../db.js";
import { ejecutarTransaccion, errorPeticion } from "../utils/transacciones.js";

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

const generarNumero = async (tx) => {
  const prefijo = `PKR-${new Date().getUTCFullYear()}-`;
  const numeros = await tx.reserva.findMany({
    where: { numero: { startsWith: prefijo } },
    select: { numero: true },
  });
  // Usar el mayor correlativo conserva la secuencia aunque haya huecos o importaciones.
  const ultimo = numeros.reduce((mayor, reserva) => {
    const sufijo = reserva.numero.slice(prefijo.length);
    return /^\d+$/.test(sufijo) ? Math.max(mayor, Number(sufijo)) : mayor;
  }, 0);
  return `${prefijo}${String(ultimo + 1).padStart(4, "0")}`;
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

  const reserva = await ejecutarTransaccion(async (tx) => {
    const cliente = await tx.usuario.findUnique({
      where: { id: req.usuario.id },
      select: { id: true, nombre: true, email: true, telefono: true, rol: true },
    });
    if (!cliente) throw errorPeticion(401, "El usuario ya no existe");
    if (cliente.rol !== "cliente") throw errorPeticion(403, "Solo los clientes pueden reservar");

    const vehiculo = await tx.vehiculo.findUnique({ where: { id: vehiculoId } });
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
        numero: await generarNumero(tx),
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
  const reservas = await prisma.reserva.findMany({
    where: { clientId: req.usuario.id },
    include: relacionesReserva,
    orderBy: { createdAt: "desc" },
  });
  res.json(reservas);
};

export const obtenerMiReserva = async (req, res) => {
  validarId(req.params.id);
  const reserva = await prisma.reserva.findFirst({
    where: { id: req.params.id, clientId: req.usuario.id },
    include: relacionesReserva,
  });
  if (!reserva) throw errorPeticion(404, "Reserva no encontrada");
  res.json(reserva);
};

export const listarReservas = async (req, res) => {
  const reservas = await prisma.reserva.findMany({
    where: { vehiculo: { createdById: req.usuario.id } },
    include: relacionesReserva,
    orderBy: { createdAt: "desc" },
  });
  res.json(reservas);
};

export const obtenerReserva = async (req, res) => {
  validarId(req.params.id);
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
        paymentDueAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
      include: relacionesReserva,
    });
  });
  res.json(reserva);
};
