import prisma from "../db.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


export const listarFavoritos = async (req, res) => {
  try {
    const favoritos = await prisma.favorito.findMany({
      // Un vehículo eliminado (soft delete) deja de aparecer en favoritos.
      where: { userId: req.usuario.id, vehiculo: { deletedAt: null } },
      include: { vehiculo: true},
      orderBy: { createdAt: "desc" },
    });

    res.json(favoritos);
  } catch (error) {
    console.error(`\nError al listar favoritos: ${error}`);
    res.status(500).json({ error: "Error al listar favoritos" });
  }
};


export const agregarFavorito = async (req, res) => {
  try {
    const { id: vehiculoId } = req.params;

    if (!UUID_REGEX.test(vehiculoId)) {
      return res.status(400).json({ error: "id de vehiculo invalido" });
    }

    const vehiculo = await prisma.vehiculo.findFirst({
      where: { id: vehiculoId, deletedAt: null },
      select: { id: true },
    });

    if (!vehiculo) {
      return res.status(404).json({ error: "vehiculo no encontrado" });
    }

    const existe = await prisma.favorito.findUnique({
        where: {
          userId_vehicleId: {
          userId: req.usuario.id,
          vehicleId: vehiculoId,
        },
      },
    });

    if (existe) {
      return res.status(409).json({ error: "vehiculo ya esta en favoritos" });
    }

    const favorito = await prisma.favorito.create({
      data: {
        userId: req.usuario.id,
        vehicleId: vehiculoId,
      },
      include: {
        vehiculo: true,
      },
    });

    res.status(201).json(favorito);
  } catch (error) {
    console.error(`\nError al agregar favorito: ${error}`);
    res.status(500).json({ error: "Error al agregar favorito" });
  }
}




export const eliminarFavorito = async (req, res) => {
  try {
    const { id: vehiculoId } = req.params;

    if (!UUID_REGEX.test(vehiculoId)) {
      return res.status(400).json({ error: "id de vehiculo invalido" });
    }

    const favorito = await prisma.favorito.findUnique({
      where: {
        userId_vehicleId: {
          userId: req.usuario.id,
          vehicleId: vehiculoId,
        },
      },
    });

    if (!favorito) {
      return res.status(404).json({ error: "Favorito no encontrado" });
    }

    await prisma.favorito.delete({
      where: { id: favorito.id },
    });

    res.json({ mensaje: "vehiculo eliminado de favoritos" });
  } catch (error) {
    console.error(`\nError al eliminar favorito: ${error}`);
    res.status(500).json({ error: "Error al eliminar favorito" });
  }
};
