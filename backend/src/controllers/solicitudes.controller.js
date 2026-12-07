import prisma from "../db.js";
import { ejecutarTransaccion, errorPeticion } from "../utils/transacciones.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TELEFONO_REGEX = /^\+?[\d\s\-()]+$/;

const ESTADOS = ["pendiente", "aprobada", "rechazada"];
const ROLES_ASIGNABLES = ["admin", "cliente"];

const datosUsuario = {
  id: true,
  nombre: true,
  email: true,
  telefono: true,
  rol: true,
  createdAt: true,
};

const datosSolicitud = {
  id: true,
  nombreNegocio: true,
  telefono: true,
  mensaje: true,
  estado: true,
  motivoRechazo: true,
  revisadoAt: true,
  createdAt: true,
};

const validarId = (id) => {
  if (typeof id !== "string" || !UUID_REGEX.test(id)) {
    throw errorPeticion(400, "ID inválido: debe ser un UUID");
  }
};

const texto = (valor, campo, { min = 0, max, obligatorio = false }) => {
  if (valor === undefined || valor === null || valor === "") {
    if (obligatorio) throw errorPeticion(400, `${campo} es obligatorio`);
    return null;
  }
  if (typeof valor !== "string") throw errorPeticion(400, `${campo} debe ser un texto`);
  const limpio = valor.trim();
  if (limpio.length < min || limpio.length > max) {
    throw errorPeticion(400, `${campo} debe tener entre ${min} y ${max} caracteres`);
  }
  return limpio || null;
};

const telefonoValido = (telefono) => {
  if (telefono === null) return null;
  const digitos = telefono.replace(/\D/g, "").length;
  if (!TELEFONO_REGEX.test(telefono) || digitos < 7 || digitos > 15) {
    throw errorPeticion(400, "El telefono no es válido");
  }
  return telefono;
};

// ---------------------------------------------------------------- cliente

/**
 * POST /solicitudes-admin  (cliente)
 * body: { nombreNegocio, telefono?, mensaje? }
 * Pide pasar a admin para publicar vehículos. Una pendiente a la vez.
 */
export const crearSolicitud = async (req, res) => {
  const nombreNegocio = texto(req.body?.nombreNegocio, "nombreNegocio", {
    min: 2,
    max: 100,
    obligatorio: true,
  });
  const telefono = telefonoValido(texto(req.body?.telefono, "telefono", { max: 30 }));
  const mensaje = texto(req.body?.mensaje, "mensaje", { max: 1000 });

  // El token puede ser anterior a un cambio de rol: mirar el rol actual.
  const actual = await prisma.usuario.findUnique({
    where: { id: req.usuario.id },
    select: { rol: true },
  });
  if (!actual) throw errorPeticion(401, "El usuario ya no existe");
  if (actual.rol !== "cliente") {
    throw errorPeticion(403, "Solo los clientes pueden pedir ser administradores");
  }

  const pendiente = await prisma.solicitudAdmin.findFirst({
    where: { usuarioId: req.usuario.id, estado: "pendiente" },
    select: { id: true },
  });
  if (pendiente) throw errorPeticion(409, "Ya tienes una solicitud pendiente");

  try {
    const solicitud = await prisma.solicitudAdmin.create({
      data: { usuarioId: req.usuario.id, nombreNegocio, telefono, mensaje },
      select: datosSolicitud,
    });
    res.status(201).json(solicitud);
  } catch (error) {
    // Dos envíos a la vez: el índice parcial deja pasar solo uno.
    if (error.code === "P2002") throw errorPeticion(409, "Ya tienes una solicitud pendiente");
    throw error;
  }
};

/** GET /solicitudes-admin/mia  (cliente) — su última solicitud o null. */
export const miSolicitud = async (req, res) => {
  const solicitud = await prisma.solicitudAdmin.findFirst({
    where: { usuarioId: req.usuario.id },
    orderBy: { createdAt: "desc" },
    select: datosSolicitud,
  });
  res.json(solicitud);
};

// ------------------------------------------------------------- superadmin

/** GET /superadmin/solicitudes?estado=pendiente|aprobada|rechazada */
export const listarSolicitudes = async (req, res) => {
  const estado = req.query.estado ?? "pendiente";
  if (!ESTADOS.includes(estado)) {
    throw errorPeticion(400, `estado debe ser: ${ESTADOS.join(", ")}`);
  }
  const solicitudes = await prisma.solicitudAdmin.findMany({
    where: { estado },
    orderBy: { createdAt: estado === "pendiente" ? "asc" : "desc" },
    select: {
      ...datosSolicitud,
      usuario: { select: datosUsuario },
      revisadoPor: { select: { id: true, nombre: true } },
    },
  });
  res.json(solicitudes);
};

/** Lee la solicitud dentro de la transacción y exige que esté pendiente. */
const solicitudPendiente = async (tx, id) => {
  const solicitud = await tx.solicitudAdmin.findUnique({
    where: { id },
    include: { usuario: { select: { id: true, rol: true, telefono: true } } },
  });
  if (!solicitud) throw errorPeticion(404, "Solicitud no encontrada");
  if (solicitud.estado !== "pendiente") {
    throw errorPeticion(409, "La solicitud ya fue revisada");
  }
  return solicitud;
};

/**
 * PUT /superadmin/solicitudes/:id/aprobar
 * La solicitud pasa a aprobada y el usuario a admin, en una transacción.
 */
export const aprobarSolicitud = async (req, res) => {
  validarId(req.params.id);
  const resultado = await ejecutarTransaccion(async (tx) => {
    const solicitud = await solicitudPendiente(tx, req.params.id);
    if (solicitud.usuario.rol !== "cliente") {
      throw errorPeticion(409, "El usuario ya no es cliente");
    }
    await tx.usuario.update({
      where: { id: solicitud.usuarioId },
      data: {
        rol: "admin",
        // Si no tenía teléfono, se usa el de la solicitud.
        ...(!solicitud.usuario.telefono && solicitud.telefono && { telefono: solicitud.telefono }),
      },
    });
    // El negocio de la solicitud pasa a ser el nombre de su empresa (si no tenía uno).
    await tx.usuario.updateMany({
      where: { id: solicitud.usuarioId, nombreEmpresa: null },
      data: { nombreEmpresa: solicitud.nombreNegocio },
    });
    return tx.solicitudAdmin.update({
      where: { id: solicitud.id },
      data: { estado: "aprobada", revisadoPorId: req.usuario.id, revisadoAt: new Date() },
      select: { ...datosSolicitud, usuario: { select: datosUsuario } },
    });
  });
  res.json(resultado);
};

/**
 * PUT /superadmin/solicitudes/:id/rechazar
 * body: { motivo }  — obligatorio; el cliente lo ve y puede volver a pedirlo.
 */
export const rechazarSolicitud = async (req, res) => {
  validarId(req.params.id);
  const motivo = texto(req.body?.motivo, "motivo", { min: 3, max: 500, obligatorio: true });
  const resultado = await ejecutarTransaccion(async (tx) => {
    const solicitud = await solicitudPendiente(tx, req.params.id);
    return tx.solicitudAdmin.update({
      where: { id: solicitud.id },
      data: {
        estado: "rechazada",
        motivoRechazo: motivo,
        revisadoPorId: req.usuario.id,
        revisadoAt: new Date(),
      },
      select: { ...datosSolicitud, usuario: { select: datosUsuario } },
    });
  });
  res.json(resultado);
};

/** GET /superadmin/usuarios?rol=admin|cliente|superadmin&q=texto  (máx. 100) */
export const listarUsuarios = async (req, res) => {
  const { rol, q } = req.query;
  if (rol !== undefined && ![...ROLES_ASIGNABLES, "superadmin"].includes(rol)) {
    throw errorPeticion(400, "rol no válido");
  }
  const busqueda = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const usuarios = await prisma.usuario.findMany({
    where: {
      ...(rol && { rol }),
      ...(busqueda && {
        OR: [
          { nombre: { contains: busqueda, mode: "insensitive" } },
          { email: { contains: busqueda, mode: "insensitive" } },
        ],
      }),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { ...datosUsuario, _count: { select: { vehiculos: true } } },
  });
  res.json(usuarios);
};

/**
 * PUT /superadmin/usuarios/:id/rol
 * body: { rol: "admin" | "cliente" }
 * - No se puede cambiar el propio rol ni el de otro superadmin.
 * - Al quitar admin, sus vehículos disponibles pasan a mantenimiento (salen
 *   del catálogo); sus reservas no se tocan.
 * - Al dar admin, sus solicitudes pendientes quedan aprobadas.
 */
export const cambiarRol = async (req, res) => {
  validarId(req.params.id);
  const rol = req.body?.rol;
  if (!ROLES_ASIGNABLES.includes(rol)) {
    throw errorPeticion(400, `rol debe ser: ${ROLES_ASIGNABLES.join(", ")}`);
  }
  if (req.params.id === req.usuario.id) {
    throw errorPeticion(409, "No puedes cambiar tu propio rol");
  }

  const resultado = await ejecutarTransaccion(async (tx) => {
    const usuario = await tx.usuario.findUnique({
      where: { id: req.params.id },
      select: { id: true, rol: true },
    });
    if (!usuario) throw errorPeticion(404, "Usuario no encontrado");
    if (usuario.rol === "superadmin") {
      throw errorPeticion(409, "No se puede cambiar el rol de un super administrador");
    }
    if (usuario.rol === rol) throw errorPeticion(409, `El usuario ya es ${rol}`);

    let vehiculosEnMantenimiento = 0;
    if (rol === "cliente") {
      ({ count: vehiculosEnMantenimiento } = await tx.vehiculo.updateMany({
        where: { createdById: usuario.id, status: "available" },
        data: { status: "maintenance" },
      }));
    } else {
      const pendiente = await tx.solicitudAdmin.findFirst({
        where: { usuarioId: usuario.id, estado: "pendiente" },
        orderBy: { createdAt: "desc" },
        select: { nombreNegocio: true },
      });
      if (pendiente) {
        await tx.usuario.updateMany({
          where: { id: usuario.id, nombreEmpresa: null },
          data: { nombreEmpresa: pendiente.nombreNegocio },
        });
      }
      await tx.solicitudAdmin.updateMany({
        where: { usuarioId: usuario.id, estado: "pendiente" },
        data: { estado: "aprobada", revisadoPorId: req.usuario.id, revisadoAt: new Date() },
      });
    }

    const actualizado = await tx.usuario.update({
      where: { id: usuario.id },
      data: { rol },
      select: datosUsuario,
    });
    return { usuario: actualizado, vehiculosEnMantenimiento };
  });
  res.json(resultado);
};
