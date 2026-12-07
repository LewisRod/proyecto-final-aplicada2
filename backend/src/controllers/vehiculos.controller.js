import { EstadoVehiculo } from "@prisma/client";
import prisma from "../db.js";
import { ESTADOS_PROXIMOS, fechaDia, fechaLegible, hoyRD } from "../utils/reservas.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const datosVehiculo = {
  id: true,
  nombre: true,
  plate: true,
  brand: true,
  model: true,
  year: true,
  color: true,
  seats: true,
  status: true,
  transmission: true,
  fuelType: true,
  category: true,
  dailyPrice: true,
  notes: true,
  imageUrls: true,
  createdAt: true,
  updatedAt: true,
};

const validarVehiculo = (body = {}, parcial = false) => {
  const errores = [];
  const data = {};

  const textos = {
    plate: true,
    brand: true,
    model: true,
    nombre: false,
    color: false,
    transmission: false,
    fuelType: false,
    category: false,
  };

  for (const [campo, obligatorio] of Object.entries(textos)) {
    const valor = body[campo];
    if (valor === undefined) {
      if (obligatorio && !parcial) errores.push(`${campo} es requerido`);
      continue;
    }
    if (typeof valor !== "string" || !valor.trim()) {
      errores.push(`${campo} debe ser un texto no vacío`);
    } else {
      data[campo] = valor.trim();
    }
  }
  if (data.plate) data.plate = data.plate.toUpperCase();

  if (body.year === undefined) {
    if (!parcial) errores.push("year es requerido");
  } else {
    const year = Number(body.year);
    const max = new Date().getFullYear() + 1;
    if (!Number.isInteger(year) || year < 1990 || year > max) {
      errores.push(`year debe ser un entero entre 1990 y ${max}`);
    } else {
      data.year = year;
    }
  }

  if (body.seats !== undefined) {
    const seats = Number(body.seats);
    if (!Number.isInteger(seats) || seats < 1 || seats > 20) {
      errores.push("seats debe ser un entero entre 1 y 20");
    } else {
      data.seats = seats;
    }
  }

  if (body.dailyPrice === undefined) {
    if (!parcial) errores.push("dailyPrice es requerido");
  } else {
    const precio = Number(body.dailyPrice);
    if (!Number.isFinite(precio) || precio <= 0) {
      errores.push("dailyPrice debe ser mayor que cero");
    } else {
      data.dailyPrice = precio;
    }
  }

  if (body.status !== undefined) {
    if (!Object.values(EstadoVehiculo).includes(body.status)) {
      errores.push(
        `status inválido. Opciones válidas: ${Object.values(EstadoVehiculo).join(", ")}`,
      );
    } else {
      data.status = body.status;
    }
  }

  if (body.notes !== undefined) {
    if (body.notes !== null && typeof body.notes !== "string") {
      errores.push("notes debe ser un texto");
    } else {
      data.notes = body.notes;
    }
  }

  if (body.imageUrls !== undefined) {
    const valido =
      Array.isArray(body.imageUrls) &&
      body.imageUrls.every((url) => typeof url === "string" && url.trim());
    if (!valido) {
      errores.push("imageUrls debe ser un arreglo de URLs");
    } else {
      data.imageUrls = body.imageUrls.map((url) => url.trim());
    }
  }

  return { errores, data };
};

/** Renta en curso de un vehículo (si está entregado a un cliente). */
const rentaEnCurso = (db, vehicleId) =>
  db.reserva.findFirst({
    where: { vehicleId, status: "activa" },
    select: { numero: true, endDate: true },
  });

export const listarVehiculos = async (req, res) => {
  try {
    const hoy = new Date(`${hoyRD()}T00:00:00.000Z`);
    const vehiculos = await prisma.vehiculo.findMany({
      where: { createdById: req.usuario.id, deletedAt: null },
      select: {
        ...datosVehiculo,
        // Para saber si se puede cambiar su estado: renta en curso y reservas por venir.
        reservas: { where: { status: "activa" }, select: { numero: true, endDate: true }, take: 1 },
        _count: {
          select: { reservas: { where: { status: { in: ESTADOS_PROXIMOS }, endDate: { gte: hoy } } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(
      vehiculos.map(({ reservas, _count, ...v }) => ({
        ...v,
        rentaActiva: reservas[0]
          ? { numero: reservas[0].numero, hasta: fechaDia(reservas[0].endDate) }
          : null,
        reservasProximas: _count.reservas,
      })),
    );
  } catch (error) {
    console.error(`\nError al listar vehiculos: ${error}`);
    res.status(500).json({ error: "Error al listar vehículos" });
  }
};

export const obtenerVehiculo = async (req, res) => {
  try {
    const { id } = req.params;

    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: "ID inválido" });
    }

    const vehiculo = await prisma.vehiculo.findFirst({
      where: { id, createdById: req.usuario.id, deletedAt: null },
      select: datosVehiculo,
    });

    if (!vehiculo) {
      return res.status(404).json({ error: "Vehículo no encontrado" });
    }

    res.json(vehiculo);
  } catch (error) {
    console.error(`\nError al obtener vehiculo: ${error}`);
    res.status(500).json({ error: "Error al obtener vehículo" });
  }
};

export const crearVehiculo = async (req, res) => {
  try {
    const { errores, data } = validarVehiculo(req.body);

    if (errores.length) {
      return res.status(400).json({ error: errores.join(". ") });
    }

    const existe = await prisma.vehiculo.findFirst({
      where: { plate: data.plate, deletedAt: null },
      select: { id: true },
    });

    if (existe) {
      return res
        .status(409)
        .json({ error: "Ya existe un vehículo con esta placa" });
    }

    const vehiculo = await prisma.vehiculo.create({
      data: { ...data, createdById: req.usuario.id },
      select: datosVehiculo,
    });

    res.status(201).json(vehiculo);
  } catch (error) {
    console.error(`\nError al registrar vehiculo: ${error}`);
    res.status(500).json({ error: "Error al registrar vehículo" });
  }
};

export const actualizarVehiculo = async (req, res) => {
  try {
    const { id } = req.params;

    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: "ID inválido" });
    }

    const { errores, data } = validarVehiculo(req.body, true);

    if (errores.length) {
      return res.status(400).json({ error: errores.join(". ") });
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: "No hay datos para actualizar" });
    }

    const vehiculo = await prisma.vehiculo.findFirst({
      where: { id, createdById: req.usuario.id, deletedAt: null },
    });

    if (!vehiculo) {
      return res.status(404).json({ error: "Vehículo no encontrado" });
    }

    // Mientras está entregado a un cliente, su estado lo maneja la renta:
    // vuelve a disponible al finalizarla.
    if (data.status !== undefined && data.status !== vehiculo.status) {
      const renta = await rentaEnCurso(prisma, id);
      if (renta) {
        return res.status(409).json({
          error: `El vehículo está rentado (${renta.numero}) hasta el ${fechaLegible(fechaDia(renta.endDate))}. Su estado cambia al finalizar la renta.`,
        });
      }
    }

    if (data.plate && data.plate !== vehiculo.plate) {
      const duplicada = await prisma.vehiculo.findFirst({
        where: { plate: data.plate, deletedAt: null, id: { not: id } },
        select: { id: true },
      });

      if (duplicada) {
        return res
          .status(409)
          .json({ error: "Ya existe un vehículo con esta placa" });
      }
    }

    const actualizado = await prisma.vehiculo.update({
      where: { id },
      data,
      select: datosVehiculo,
    });

    res.json(actualizado);
  } catch (error) {
    console.error(`\nError al actualizar vehiculo: ${error}`);
    res.status(500).json({ error: "Error al actualizar vehículo" });
  }
};

/**
 * DELETE /vehiculos/:id
 * Solo se elimina un vehículo en mantenimiento y sin renta activa ni reservas
 * por venir. Si tiene historial de reservas se hace soft delete (deletedAt):
 * desaparece del catálogo y del panel, pero sus reservas y pagos se conservan.
 * Si nunca tuvo reservas se borra de verdad.
 */
export const eliminarVehiculo = async (req, res) => {
  try {
    const { id } = req.params;

    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: "ID inválido" });
    }

    const vehiculo = await prisma.vehiculo.findFirst({
      where: { id, createdById: req.usuario.id, deletedAt: null },
      select: { id: true, status: true },
    });

    if (!vehiculo) {
      return res.status(404).json({ error: "Vehículo no encontrado" });
    }

    const renta = await rentaEnCurso(prisma, id);
    if (renta) {
      return res.status(409).json({
        error: `El vehículo está rentado (${renta.numero}) hasta el ${fechaLegible(fechaDia(renta.endDate))}. Podrás eliminarlo cuando termine la renta.`,
      });
    }

    if (vehiculo.status !== EstadoVehiculo.maintenance) {
      return res.status(409).json({ error: "Pon el vehículo en mantenimiento antes de eliminarlo." });
    }

    const proxima = await prisma.reserva.findFirst({
      where: {
        vehicleId: id,
        status: { in: ESTADOS_PROXIMOS },
        endDate: { gte: new Date(`${hoyRD()}T00:00:00.000Z`) },
      },
      orderBy: { startDate: "asc" },
      select: { numero: true, startDate: true },
    });
    if (proxima) {
      return res.status(409).json({
        error: `El vehículo tiene reservas por venir (${proxima.numero}, desde el ${fechaLegible(fechaDia(proxima.startDate))}). Cancélalas antes de eliminarlo.`,
      });
    }

    const totalReservas = await prisma.reserva.count({ where: { vehicleId: id } });

    if (totalReservas > 0) {
      await prisma.vehiculo.update({ where: { id }, data: { deletedAt: new Date() } });
      return res.json({
        mensaje: "Vehículo eliminado. Su historial de reservas se conserva.",
        conservado: true,
      });
    }

    await prisma.vehiculo.delete({ where: { id } });

    res.json({ mensaje: "Vehículo eliminado correctamente", conservado: false });
  } catch (error) {
    console.error(`\nError al eliminar vehiculo: ${error}`);
    res.status(500).json({ error: "Error al eliminar vehículo" });
  }
};
