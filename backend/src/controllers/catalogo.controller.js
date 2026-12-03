import prisma from "../db.js";

export const obtenerCatalogoVehiculos = async (req, res) => {
    try {
        const {
            category,
            tipo,
            brand,
            transmission,
            fuelType,
            seats,
            precioMin,
            precioMax,
            buscar,
            fechaInicio,
            fechaFin,
            orden,
            sort,
            page = "1",
            limit = "10"
        } = req.query;

        const where = {
            status: "available"
        };

        const categoriaFiltro = category || tipo;
        if (categoriaFiltro) {
            where.category = categoriaFiltro;
        }

        if (brand) {
            where.brand = {contains: brand, mode: "insensitive"};
        }

        if (transmission) {
            where.transmission = transmission;
        }

        if (fuelType) {
            where.fuelType = fuelType;
        }

        if (seats) {
            where.seats = parseInt(seats);
        }

        if (precioMin || precioMax) {
            where.dailyPrice = {};
            if (precioMin) where.dailyPrice.gte = parseFloat(precioMin);
            if (precioMax) where.dailyPrice.lte = parseFloat(precioMax);
        }

        if (buscar) {
            where.OR = [
                { nombre: { contains: buscar, mode: "insensitive"} },
                { brand: { contains: buscar, mode: "insensitive"} },
                { model: { contains: buscar, mode: "insensitive"} }
            ];
        }

        if (fechaInicio && fechaFin) {
            const inicio = new Date(fechaInicio);
            const fin = new Date(fechaFin);

            if (inicio > fin) {
                return res.status(400).json({ error: "La fecha de inicio no puede ser mayor que la fecha de fin."});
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

        const pageNumber = Number(page);
        const pageSize = Number(limit);

        if (
            !Number.isInteger(pageNumber) ||
            !Number.isInteger(pageSize) ||
            pageNumber < 1 ||
            pageSize < 1 ||
            pageSize > 50
        ) {
            return res.status(400).json({
                error: "Los parámetros de paginación son inválidos."
            });
        }

        const skip = (pageNumber - 1) * pageSize;

        const criterioOrden = orden || sort || "recientes";
        let orderBy;

        switch (criterioOrden) {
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

        const vehiculos = await prisma.vehiculo.findMany({
            where,
            orderBy,
            skip,
            take: pageSize,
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
            }
        });
      }

      where.reservas = {
        none: {
          status: {
            notIn: ["cancelada", "finalizada"],
          },
          startDate: { lte: fin },
          endDate: { gte: inicio },
        },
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
      case "antiguos":
        orderBy = { createdAt: "asc" };
        break;
      case "recientes":
      case "recomendados":
        orderBy = { createdAt: "desc" };
        break;
      default:
        return res.status(400).json({
          error: "El ordenamiento solicitado no es válido",
        });
    }

    const vehiculos = await prisma.vehiculo.findMany({
      where,
      orderBy,
    });

    return res.json({ vehiculos });
  } catch (error) {
    console.error("Error al obtener vehículos:", error);
    return res.status(500).json({
      error: "Error interno al obtener vehículos",
    });
  }
};

export const obtenerDetalleVehiculo = async (req, res) => {
  try {
    const { id } = req.params;

    const vehiculo = await prisma.vehiculo.findFirst({
      where: { id, status: "available" },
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
      },
    });
    if (!vehiculo) {
      return res
        .status(404)
        .json({
          error: "Vehículo no encontrado o no disponible en el catálogo.",
        });
    }

    res.json(vehiculo);
  } catch (error) {
    res
      .status(500)
      .json({ error: "Error al consultar el detalle del vehículo" });
  }
};

export const verificarDisponibilidadVehiculo = async (req, res) => {
  try {
    const { id } = req.params;
    const { fechaInicio, fechaFin } = req.query;

    if (!fechaInicio || !fechaFin) {
      return res
        .status(400)
        .json({ error: "Debe proporcionar fechaInicio y fechaFin." });
    }

    const inicio = new Date(fechaInicio);
    const fin = new Date(fechaFin);

    if (inicio > fin) {
      return res
        .status(400)
        .json({
          error:
            "La fecha de inicio debe ser anterior o igual a la fecha de fin.",
        });
    }

    const vehiculo = await prisma.vehiculo.findFirst({
      where: {
        id,
        status: "available",
      },
      select: {
        id: true,
        nombre: true,
        brand: true,
        model: true,
        dailyPrice: true,
      },
    });

    if (!vehiculo) {
      return res
        .status(404)
        .json({
          error: "Vehículo no encontrado o no disponible para alquiler.",
        });
    }

    const reservaSolapada = await prisma.reserva.findFirst({
      where: {
        vehicleId: id,
        status: {
          notIn: ["cancelada", "finalizada"],
        },
        startDate: { lte: fin },
        endDate: { gte: inicio },
      },
    });

    if (reservaSolapada) {
      return res.json({
        disponible: false,
        vehiculoId: vehiculo.id,
        fechaInicio,
        fechaFin,
        mensaje: "El vehículo ya tiene una reserva en el período seleccionado.",
      });
    }

    res.json({
      disponible: true,
      vehiculoId: vehiculo.id,
      precioDiario: vehiculo.dailyPrice,
      fechaInicio,
      fechaFin,
      mensaje: "El vehículo está disponible para las fechas solicitadas.",
    });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Error al verificar la disponibilidad" + error.message });
  }
};
