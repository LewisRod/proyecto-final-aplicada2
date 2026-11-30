import prisma from "../db.js";

export const obtenerCatalogoVehiculos = async (req, res) => {
    try {
        const {category, brand, transmission, fuelType, seats, precioMin, precioMax, buscar, fechaInicio, fechaFin} = req.query;

        const where = {
            status: "available"
        };

        if (category) {
            where.category = category;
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

        const vehiculos = await prisma.vehiculo.findMany({
            where,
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
            orderBy: { createdAt: "desc" }
        });

        res.json(vehiculos);
    } catch (error) {
        res.status(500).json({ error: "Error al obtener el catálogo de vehículos"});
    }
};

export const obtenerDetalleVehiculo = async (req, res) => {
    try {
        const { id } = req.params;

        const vehiculo = await prisma.vehiculo.findFirst({
            where: {id, status: 'available'},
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
                status: true
            }
        });
        if (!vehiculo) {
            return res.status(404).json({ error: 'Vehículo no encontrado o no disponible en el catálogo.'});
        }

        res.json(vehiculo);
    } catch (error) {
        res.status(500).json({ error: 'Error al consultar el detalle del vehículo'});
    }
};

export const verificarDisponibilidadVehiculo = async (req, res) => {
  try {
    const { id } = req.params;
    const { fechaInicio, fechaFin } = req.query;

    if (!fechaInicio || !fechaFin) {
      return res.status(400).json({ error: 'Debe proporcionar fechaInicio y fechaFin.'});
    }

    const inicio = new Date(fechaInicio);
    const fin = new Date(fechaFin);

    if (inicio > fin) {
      return res.status(400).json({ error: 'La fecha de inicio debe ser anterior o igual a la fecha de fin.'});
    }

    const vehiculo = await prisma.vehiculo.findFirst({
      where: {
        id,
        status: 'available'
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
      return res.status(404).json({ error: 'Vehículo no encontrado o no disponible para alquiler.'});
    }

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
    res.status(500).json({error: 'Error al verificar la disponibilidad' + error.message});
  }
};