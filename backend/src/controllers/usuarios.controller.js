import prisma from "../db.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const datosUsuario = {
  id: true,
  nombre: true,
  email: true,
  telefono: true,
  createdAt: true,
};

// Usuarios con al menos una reserva sobre un vehículo del administrador.
const asociadoAlAdmin = (adminId) => ({
  reservas: { some: { vehiculo: { createdById: adminId } } },
});

export const listarUsuarios = async (req, res) => {
  try {
    const usuarios = await prisma.usuario.findMany({
      where: asociadoAlAdmin(req.usuario.id),
      select: datosUsuario,
      orderBy: { nombre: "asc" },
    });

    res.json({ usuarios });
  } catch (error) {
    console.error(`\nError al listar usuarios: `, error);
    res.status(500).json({ error: "Error al listar usuarios" });
  }
};

export const obtenerUsuario = async (req, res) => {
  try {
    const { id } = req.params;

    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: "El id de usuario no es válido" });
    }

    const usuario = await prisma.usuario.findFirst({
      where: { id, ...asociadoAlAdmin(req.usuario.id) },
      select: datosUsuario,
    });

    // Mismo 404 si no existe o no está asociado, para no revelar que existe.
    if (!usuario) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    res.json({ usuario });
  } catch (error) {
    console.error(`\nError al obtener el usuario: `, error);
    res.status(500).json({ error: "Error al obtener el usuario" });
  }
};
