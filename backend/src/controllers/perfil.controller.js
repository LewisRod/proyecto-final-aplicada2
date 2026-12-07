import prisma from "../db.js";

const datosPerfil = {
  id: true,
  nombre: true,
  email: true,
  rol: true,
  telefono: true,
  avatarUrl: true,
  createdAt: true,
};

export const obtenerPerfil = async (req, res) => {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.usuario.id },
      select: {
        ...datosPerfil,
        _count: { select: { reservas: true, favoritos: { where: { vehiculo: { deletedAt: null } } } } },
      },
    });

    if (!usuario) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    const { _count, ...datos } = usuario;
    res.json({
      usuario: {
        ...datos,
        totalReservas: _count.reservas,
        totalFavoritos: _count.favoritos,
      },
    });
  } catch (error) {
    console.error(`
Error al obtener el perfil: `, error);
    res.status(500).json({ error: "Error al obtener el perfil" });
  }
};

export const actualizarPerfil = async (req, res) => {
  try {
    // Solo estos campos son editables. Prisma omite los que llegan undefined.
    const { nombre, telefono, avatarUrl } = req.body;

    const usuario = await prisma.usuario.update({
      where: { id: req.usuario.id },
      data: { nombre, telefono, avatarUrl },
      select: datosPerfil,
    });

    res.json({ usuario });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    console.error(`\nError al actualizar el perfil: `, error);
    res.status(500).json({ error: "Error al actualizar el perfil" });
  }
};
