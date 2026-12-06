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

const LIMITE_POR_DEFECTO = 20;
const LIMITE_MAXIMO = 100;

// Entero >= 1 o el valor por defecto si falta o no es válido.
const enteroPositivo = (valor, porDefecto) => {
  const n = Number.parseInt(valor, 10);
  return Number.isInteger(n) && n >= 1 ? n : porDefecto;
};

export const listarUsuarios = async (req, res) => {
  try {
    const limite = Math.min(
      enteroPositivo(req.query.limite, LIMITE_POR_DEFECTO),
      LIMITE_MAXIMO,
    );
    const pagina = enteroPositivo(req.query.pagina, 1);
    const where = asociadoAlAdmin(req.usuario.id);

    const [usuarios, total] = await Promise.all([
      prisma.usuario.findMany({
        where,
        select: datosUsuario,
        // id desempata nombres iguales para que las páginas no se solapen.
        orderBy: [{ nombre: "asc" }, { id: "asc" }],
        skip: (pagina - 1) * limite,
        take: limite,
      }),
      prisma.usuario.count({ where }),
    ]);

    res.json({ usuarios, total, pagina, limite });
  } catch (error) {
    console.error(`
Error al listar usuarios: `, error);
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
