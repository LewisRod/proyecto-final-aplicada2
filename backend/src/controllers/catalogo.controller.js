import prisma from "../db.js";
import { vencerReservasPorPagar } from "../utils/reservas.js";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Fecha AAAA-MM-DD válida (sin 30 de febrero) o null.
const convertirFecha = (valor) => {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor ? null : fecha;
};

// Marca si el usuario autenticado tiene el vehículo en favoritos. Sin sesión
// no se consulta (un where con userId undefined traería todos los favoritos).
const selectEsFavorito = (usuarioId) =>
  usuarioId
    ? { favoritos: { where: { userId: usuarioId }, select: { id: true }, take: 1 } }
    : {};

// Nombre de la empresa dueña del vehículo (null si el admin no lo configuró).
const selectEmpresa = { createdBy: { select: { nombreEmpresa: true } } };

const conEsFavorito = ({ favoritos, createdBy, ...vehiculo }) => ({
  ...vehiculo,
  empresa: createdBy?.nombreEmpresa ?? null,
  esFavorito: Boolean(favoritos?.length),
});

const ERROR_FECHAS = "Las fechas deben ser válidas y tener formato AAAA-MM-DD.";

export const obtenerCatalogoVehiculos = async (req, res) => {
    try {
        const {
            search,
            fechaInicio,
            fechaFin,
            sort = "recientes",
            categoria,
            favoritos
        } = req.query;

        const where = {
            status: "available",
            deletedAt: null,
        };

        if (categoria) {
            where.category = categoria;
        }

        if (search?.trim()) {
            where.OR = [
                { nombre: { contains: search.trim(), mode: "insensitive" } },
                { brand: { contains: search.trim(), mode: "insensitive" } },
                { model: { contains: search.trim(), mode: "insensitive" } }
            ];
        }

        if (fechaInicio || fechaFin) {
            const inicio = convertirFecha(fechaInicio);
            const fin = convertirFecha(fechaFin);
            if (!inicio || !fin) {
                return res.status(400).json({ error: ERROR_FECHAS });
            }

            if (inicio > fin) {
                return res.status(400).json({ error: "La fecha de inicio no puede ser mayor que la fecha de fin." });
            }

            where.reservas = {
                none: {
                    status: {
                        notIn: ["cancelada", "finalizada"]
                    },
                    startDate: { lte: fin },
                    endDate: { gte: inicio }
                }
            };
        }

        // "?favoritos=false" no debe filtrar: solo "true" o "1".
        if ((favoritos === "true" || favoritos === "1") && req.usuario?.id) {
            where.favoritos = {
                some: {
                    userId: req.usuario.id
                }
            };
        }

        let orderBy;

        switch (sort) {
            case "precio_asc":
                orderBy = { dailyPrice: "asc" };
                break;
            case "precio_desc":
                orderBy = { dailyPrice: "desc" };
                break;
            case "anio_desc":
                orderBy = { year: "desc" };
                break;
            case "anio_asc":
                orderBy = { year: "asc" };
                break;
            case "marca_asc":
                orderBy = { brand: "asc" };
                break;
            case "antiguos":
                orderBy = { createdAt: "asc" };
                break;
            case "recientes":
            default:
                orderBy = { createdAt: "desc" };
                break;
        }

        // Las reservas por pagar vencidas no deben ocultar vehículos.
        if (where.reservas) await vencerReservasPorPagar(prisma);

        const vehiculos = await prisma.vehiculo.findMany({
            where,
            orderBy,
            select: {
                id: true,
                nombre: true,
                brand: true,
                model: true,
                year: true,
                color: true,
                seats: true,
                dailyPrice: true,
                transmission: true,
                fuelType: true,
                category: true,
                notes: true,
                imageUrls: true,
                status: true,
                ...selectEmpresa,
                ...selectEsFavorito(req.usuario?.id),
            }
        });

        res.json(vehiculos.map(conEsFavorito));
    } catch (error) {
        res.status(500).json({ error: "Error al obtener el catálogo de vehículos" });
    }
};

export const obtenerDetalleVehiculo = async (req, res) => {
    try {
        const { id } = req.params;
        if (!UUID_REGEX.test(id)) {
            return res.status(400).json({ error: 'ID inválido: debe ser un UUID' });
        }

        const vehiculo = await prisma.vehiculo.findFirst({
            where: { id, status: 'available', deletedAt: null },
            select: {
                id: true,
                nombre: true,
                brand: true,
                model: true,
                year: true,
                color: true,
                seats: true,
                dailyPrice: true,
                transmission: true,
                fuelType: true,
                category: true,
                notes: true,
                imageUrls: true,
                status: true,
                ...selectEmpresa,
                ...selectEsFavorito(req.usuario?.id)
            }
        });
        if (!vehiculo) {
            return res.status(404).json({ error: 'Vehículo no encontrado o no disponible en el catálogo.' });
        }

        res.json(conEsFavorito(vehiculo));
    } catch (error) {
        res.status(500).json({ error: 'Error al consultar el detalle del vehículo' });
    }
};

export const verificarDisponibilidadVehiculo = async (req, res) => {
  try {
    const { id } = req.params;
    const { fechaInicio, fechaFin } = req.query;

    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'ID inválido: debe ser un UUID' });
    }
    if (!fechaInicio || !fechaFin) {
      return res.status(400).json({ error: 'Debe proporcionar fechaInicio y fechaFin.' });
    }

    const inicio = convertirFecha(fechaInicio);
    const fin = convertirFecha(fechaFin);
    if (!inicio || !fin) {
      return res.status(400).json({ error: ERROR_FECHAS });
    }

    if (inicio > fin) {
      return res.status(400).json({ error: 'La fecha de inicio debe ser anterior o igual a la fecha de fin.' });
    }

    const vehiculo = await prisma.vehiculo.findFirst({
      where: {
        id,
        status: 'available',
        deletedAt: null
      },
      select: {
        id: true,
        nombre: true,
        brand: true,
        model: true,
        dailyPrice: true
      }
    });

    if (!vehiculo) {
      return res.status(404).json({ error: 'Vehículo no encontrado o no disponible para alquiler.' });
    }

    await vencerReservasPorPagar(prisma);
    const reservaSolapada = await prisma.reserva.findFirst({
      where: {
        vehicleId: id,
        status: {
          notIn: ['cancelada', 'finalizada']
        },
        startDate: { lte: fin },
        endDate: { gte: inicio }
      }
    });

    if (reservaSolapada) {
      return res.json({
        disponible: false,
        vehiculoId: vehiculo.id,
        fechaInicio,
        fechaFin,
        mensaje: 'El vehículo ya tiene una reserva en el período seleccionado.'
      });
    }

    res.json({
      disponible: true,
      vehiculoId: vehiculo.id,
      precioDiario: vehiculo.dailyPrice,
      fechaInicio,
      fechaFin,
      mensaje: 'El vehículo está disponible para las fechas solicitadas.'
    });
  } catch (error) {
    // No exponer detalles internos de la base al cliente.
    console.error(`[catalogo] disponibilidad: ${error.message}`);
    res.status(500).json({ error: 'Error al verificar la disponibilidad' });
  }
};

/**
 * GET /catalogo/vehiculos/:id/reservas
 * Rangos de fechas ocupados del vehículo, para marcar el calendario.
 * Solo fechas: nunca datos del cliente de otras reservas.
 */
export const obtenerFechasOcupadas = async (req, res) => {
  const { id } = req.params;
  if (!UUID_REGEX.test(id)) {
    return res.status(400).json({ error: "ID inválido: debe ser un UUID" });
  }
  try {
    const vehiculo = await prisma.vehiculo.findFirst({
      where: { id, status: "available", deletedAt: null },
      select: { id: true },
    });
    if (!vehiculo) {
      return res.status(404).json({ error: "Vehículo no encontrado o no disponible en el catálogo." });
    }
    await vencerReservasPorPagar(prisma);
    // Mismo criterio que la creación de reservas: todo lo que no esté
    // cancelado ni finalizado aparta las fechas.
    const hoy = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    const reservas = await prisma.reserva.findMany({
      where: { vehicleId: id, status: { notIn: ["cancelada", "finalizada"] }, endDate: { gte: hoy } },
      select: { startDate: true, endDate: true },
      orderBy: { startDate: "asc" },
    });
    res.json(
      reservas.map((r) => ({
        fechaInicio: r.startDate.toISOString().slice(0, 10),
        fechaFin: r.endDate.toISOString().slice(0, 10),
      })),
    );
  } catch (error) {
    console.error(`[catalogo] fechas ocupadas: ${error.message}`);
    res.status(500).json({ error: "Error al obtener las fechas ocupadas" });
  }
};
