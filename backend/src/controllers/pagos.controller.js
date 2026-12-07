import prisma from "../db.js";
import { ejecutarTransaccion, errorPeticion } from "../utils/transacciones.js";
import { nuevoPlazoPago, vencerReservasPorPagar } from "../utils/reservas.js";

// Texto opcional: null si falta o queda vacío; 400 si no es texto o es muy largo.
const textoOpcional = (valor, campo, maximo) => {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== "string" || valor.trim().length > maximo) {
    throw errorPeticion(400, `${campo} debe ser un texto de hasta ${maximo} caracteres`);
  }
  return valor.trim() || null;
};

const validarId = (id) => {
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw errorPeticion(400, "ID inválido: debe ser un UUID");
  }
};

export const listarPagos = async (req, res) => {
  await vencerReservasPorPagar(prisma);
  const pagos = await prisma.pago.findMany({
    where: { reserva: { vehiculo: { createdById: req.usuario.id } } },
    include: {
      reserva: {
        include: {
          vehiculo: true,
          cliente: { select: { id: true, nombre: true, email: true, telefono: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json(pagos);
};

export const listarMisPagos = async (req, res) => {
  const pagos = await prisma.pago.findMany({
    where: { reserva: { clientId: req.usuario.id } },
    include: {
      reserva: {
        select: {
          id: true,
          numero: true,
          startDate: true,
          endDate: true,
          status: true,
          totalPrice: true,
          vehiculo: {
            select: {
              id: true,
              nombre: true,
              brand: true,
              model: true,
              imageUrls: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json(pagos);
};



export const registrarPago = async (req, res) => {
  const { reservationId, metodoPago } = req.body ?? {};
  if (!reservationId || !metodoPago) {
    throw errorPeticion(400, "Reserva y metodo de pago requeridos");
  }
  validarId(reservationId);
  if (!["Transferencia", "Efectivo"].includes(metodoPago)) {
    throw errorPeticion(400, "Método de pago inválido");
  }
  const referencia = textoOpcional(req.body.referencia, "referencia", 100);
  const notas = textoOpcional(req.body.notas, "notas", 1000);
  const comprobantePath = textoOpcional(req.body.comprobantePath, "comprobantePath", 300);
  // Una transferencia se revisa contra su comprobante: sin él no se reporta.
  if (metodoPago === "Transferencia" && !comprobantePath) {
    throw errorPeticion(400, "Adjunta el comprobante de la transferencia");
  }
  // Solo un comprobante subido por este cliente para esta reserva
  // (POST /archivos/comprobantes guarda en {cliente}/{reserva}/...).
  if (
    comprobantePath &&
    (!comprobantePath.startsWith(`${req.usuario.id}/${reservationId}/`) || comprobantePath.includes(".."))
  ) {
    throw errorPeticion(400, "El comprobante no pertenece a esta reserva");
  }

  const pago = await ejecutarTransaccion(async (tx) => {
    const reserva = await tx.reserva.findUnique({ where: { id: reservationId } });
    if (!reserva) throw errorPeticion(404, "Reserva no encontrada");
    if (reserva.clientId !== req.usuario.id) {
      throw errorPeticion(403, "No tienes permiso para pagar esta reserva");
    }
    if (reserva.status !== "pendiente_pago") {
      throw errorPeticion(400, "La reserva no esta pendiente de pago");
    }
    if (reserva.paymentDueAt && reserva.paymentDueAt < new Date()) {
      throw errorPeticion(409, "El plazo de 48 horas para pagar esta reserva venció");
    }

    const pagoPendiente = await tx.pago.findFirst({
      where: { reservationId, estado: "pendiente" },
    });
    if (pagoPendiente) {
      throw errorPeticion(400, "La reserva ya tiene un pago pendiente");
    }

    return tx.pago.create({
      data: {
        reservationId,
        monto: reserva.totalPrice,
        metodoPago,
        referencia,
        comprobantePath,
        notas,
        createdById: req.usuario.id,
      },
    });
  });
  res.status(201).json(pago);
};





export const confirmarPago = async (req, res) => {
  const { id } = req.params;
  validarId(id);
  await ejecutarTransaccion(async (tx) => {
    const pago = await tx.pago.findUnique({
      where: { id },
      include: { reserva: { include: { vehiculo: true } } },
    });
    if (!pago) throw errorPeticion(404, "Pago no encontrado");
    if (pago.reserva.vehiculo.createdById !== req.usuario.id) {
      throw errorPeticion(403, "No tienes permiso para confirmar este pago");
    }
    if (pago.estado !== "pendiente") {
      throw errorPeticion(400, "El pago no está pendiente");
    }
    if (pago.reserva.status !== "pendiente_pago") {
      throw errorPeticion(409, "La reserva no está pendiente de pago");
    }

    await tx.pago.update({ where: { id }, data: { estado: "completado" } });
    await tx.reserva.update({
      where: { id: pago.reservationId },
      data: { status: "confirmada" },
    });
  });
  res.json({ mensaje: "Pago confirmado correctamente" });
};



export const rechazarPago = async (req, res) => {
  const { id } = req.params;
  validarId(id);
  const { motivoRechazo } = req.body ?? {};
  if (typeof motivoRechazo !== "string" || !motivoRechazo.trim()) {
    throw errorPeticion(400, "El motivo del rechazo es requerido");
  }

  const pago = await ejecutarTransaccion(async (tx) => {
    const actual = await tx.pago.findUnique({
      where: { id },
      include: { reserva: { include: { vehiculo: true } } },
    });
    if (!actual) throw errorPeticion(404, "Pago no encontrado");
    if (actual.reserva.vehiculo.createdById !== req.usuario.id) {
      throw errorPeticion(403, "No tienes permiso para rechazar este pago");
    }
    if (actual.estado !== "pendiente") {
      throw errorPeticion(400, "El pago no está pendiente");
    }
    // Rechazar el comprobante permite reportar otro; no confirma la reserva.
    // Como en Supabase, el cliente recibe 48 h nuevas para volver a pagar.
    if (actual.reserva.status === "pendiente_pago") {
      await tx.reserva.update({
        where: { id: actual.reservationId },
        data: { paymentDueAt: nuevoPlazoPago() },
      });
    }
    return tx.pago.update({
      where: { id },
      data: { estado: "fallido", motivoRechazo: motivoRechazo.trim().slice(0, 500) },
    });
  });
  res.json(pago);
}