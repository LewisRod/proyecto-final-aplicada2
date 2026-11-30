import prisma from "../db.js";


const validarAnio = (valor) => {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 2000 && n <= 2100 ? n : null;
};


const rangoAnioTz = (anio) => ({
  gte: new Date(`${anio}-01-01T04:00:00.000Z`),
  lt: new Date(`${anio + 1}-01-01T04:00:00.000Z`),
});


const rangoAnioFecha = (anio) => ({
  gte: new Date(`${anio}-01-01T00:00:00.000Z`),
  lt: new Date(`${anio + 1}-01-01T00:00:00.000Z`),
});

const parseFecha = (valor) => {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
};


export const getIngresos = async (req, res) => {
  try {
    const adminId = req.usuario.id;
    const anio = validarAnio(req.query.anio ?? new Date().getFullYear());
    if (!anio) return res.status(400).json({ error: "Año invalido" });

    const pagos = await prisma.pago.findMany({
      where: {
        estado: "completado",
        createdAt: rangoAnioTz(anio),
        reserva: { vehiculo: { createdById: adminId } },
      },
      select: { monto: true, createdAt: true },
    });

    const meses = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, total: 0 }));
    for (const p of pagos) {
      
      const local = new Date(p.createdAt.getTime() - 4 * 60 * 60 * 1000);
      meses[local.getUTCMonth()].total += Number(p.monto);
    }

    res.json({
      anio,
      totalAnual: meses.reduce((acc, m) => acc + m.total, 0),
      meses,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al consultar ingresos" });
  }
};


export const getVehiculosMasRentados = async (req, res) => {
  try {
    const adminId = req.usuario.id;
    const { anio, desde, hasta } = req.query;
    const limite = Math.min(Math.max(Number(req.query.limite) || 5, 1), 50);

    const filtroFecha = {};
    if (anio) {
      const a = validarAnio(anio);
      if (!a) return res.status(400).json({ error: "Año invalido" });
      Object.assign(filtroFecha, rangoAnioFecha(a));
    } else {
      if (desde) {
        const d = parseFecha(desde);
        if (!d) return res.status(400).json({ error: "Fecha 'desde' invalida" });
        filtroFecha.gte = d;
      }
      if (hasta) {
        const h = parseFecha(hasta);
        if (!h) return res.status(400).json({ error: "Fecha 'hasta' invalida" });
        filtroFecha.lte = h;
      }
    }

    const ranking = await prisma.reserva.groupBy({
      by: ["vehicleId"],
      where: {
        status: { not: "cancelada" }, 
        vehiculo: { createdById: adminId },
        ...(Object.keys(filtroFecha).length && { startDate: filtroFecha }),
      },
      _count: { id: true },
      _sum: { totalPrice: true, days: true },
      orderBy: { _count: { id: "desc" } },
      take: limite,
    });

    const vehiculos = await prisma.vehiculo.findMany({
      where: { id: { in: ranking.map((r) => r.vehicleId) } },
      select: {
        id: true, nombre: true, brand: true, model: true,
        year: true, plate: true, imageUrls: true,
      },
    });

    const resultado = ranking.map((r) => {
      const v = vehiculos.find((x) => x.id === r.vehicleId);
      return {
        vehiculoId: r.vehicleId,
        nombre: v?.nombre ?? `${v?.brand} ${v?.model}`,
        marca: v?.brand,
        modelo: v?.model,
        anio: v?.year,
        placa: v?.plate,
        imagen: v?.imageUrls?.[0] ?? null,
        totalReservas: r._count.id,
        diasAlquilado: r._sum.days ?? 0,
        ingresosEstimados: Number(r._sum.totalPrice ?? 0),
      };
    });

    res.json(resultado);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al consultar vehiculos mas rentados" });
  }
};


export const getEstadisticasReservas = async (req, res) => {
  try {
    const adminId = req.usuario.id;
    const anio = validarAnio(req.query.anio ?? new Date().getFullYear());
    if (!anio) return res.status(400).json({ error: "Año invalido" });

    const grupos = await prisma.reserva.groupBy({
      by: ["status"],
      where: {
        vehiculo: { createdById: adminId },
        startDate: rangoAnioFecha(anio),
      },
      _count: { id: true },
    });

    const conteo = {
      pendiente: 0, pendiente_pago: 0, confirmada: 0,
      activa: 0, finalizada: 0, cancelada: 0,
    };
    for (const g of grupos) conteo[g.status] = g._count.id;

    res.json({
      anio,
      totalReservas: Object.values(conteo).reduce((a, b) => a + b, 0),
      pendientes: conteo.pendiente,
      pendientesPago: conteo.pendiente_pago,
      confirmadas: conteo.confirmada,
      activas: conteo.activa,
      finalizadas: conteo.finalizada,
      canceladas: conteo.cancelada,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al consultar estadisticas" });
  }
};