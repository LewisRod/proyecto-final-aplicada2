// Reglas de reservas compartidas por reservas, pagos y catálogo.

/**
 * Cancela las reservas aceptadas (pendiente_pago) cuyo plazo de 48 h venció
 * sin que el cliente reportara un pago. Si hay un pago en revisión no vence:
 * espera a que el administrador lo confirme o rechace.
 *
 * Se llama antes de consultar disponibilidad o listar reservas (vencimiento
 * "perezoso"), así no hace falta un cron y las fechas vencidas se liberan.
 */
export const vencerReservasPorPagar = (db) =>
  db.reserva.updateMany({
    where: {
      status: "pendiente_pago",
      paymentDueAt: { lt: new Date() },
      pagos: { none: { estado: "pendiente" } },
    },
    data: { status: "cancelada" },
  });

/** Nuevo plazo de pago: 48 horas desde ahora. */
export const PLAZO_PAGO_MS = 48 * 60 * 60 * 1000;
export const nuevoPlazoPago = () => new Date(Date.now() + PLAZO_PAGO_MS);

/** Estados desde los que se puede cancelar. */
export const CANCELABLES_ADMIN = ["pendiente", "pendiente_pago", "confirmada"];
// El cliente no cancela una reserva ya pagada: eso lo gestiona el admin.
export const CANCELABLES_CLIENTE = ["pendiente", "pendiente_pago"];

/** Fecha de hoy en República Dominicana, como "AAAA-MM-DD". */
export const hoyRD = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santo_Domingo" }).format(new Date());

/** Fecha de una columna @db.Date ("AAAA-MM-DD"). */
export const fechaDia = (fecha) => fecha.toISOString().slice(0, 10);

/** "2026-12-18" → "18/12/2026" para los mensajes de error. */
export const fechaLegible = (dia) => dia.split("-").reverse().join("/");

/** Reservas que todavía apartan el vehículo pero aún no empiezan. */
export const ESTADOS_PROXIMOS = ["pendiente", "pendiente_pago", "confirmada"];

/** Avance del alquiler: entregar el vehículo y finalizar la renta. */
export const SIGUIENTE_ESTADO = {
  entregar: { desde: "confirmada", hacia: "activa", error: "Solo se puede entregar una reserva confirmada (pagada)" },
  finalizar: { desde: "activa", hacia: "finalizada", error: "Solo se puede finalizar una renta en curso" },
};
