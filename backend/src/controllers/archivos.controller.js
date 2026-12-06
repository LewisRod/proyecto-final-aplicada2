import prisma from "../db.js";
import {
  BUCKET_PRIVADO,
  BUCKET_PUBLICO,
  borrar,
  detectarFormato,
  keyDesdeUrlPublica,
  nombreUnico,
  storageConfigurado,
  subir,
  urlFirmada,
  urlPublica,
} from "../lib/storage.js";

const IMAGENES = ["image/jpeg", "image/png", "image/webp"];
const MAX_URLS_A_BORRAR = 20;

function sinStorage(res) {
  return res.status(503).json({ error: "El almacenamiento de archivos no está configurado" });
}

/** Valida el archivo recibido por multer. Devuelve { tipo, ext } o responde 400. */
function validarArchivo(req, res, permitidos, mensajeFormato) {
  if (!req.file) {
    res.status(400).json({ error: "Falta el archivo", errores: { archivo: "Elige un archivo." } });
    return null;
  }
  const formato = detectarFormato(req.file.buffer, permitidos);
  if (!formato) {
    res.status(400).json({ error: mensajeFormato, errores: { archivo: mensajeFormato } });
    return null;
  }
  return formato;
}

/**
 * Convierte una lista de URLs públicas en keys borrables por este usuario:
 * solo de nuestro bucket y dentro de su carpeta ({carpeta}/{userId}/).
 */
function keysPropias(urls, carpeta, userId) {
  if (!Array.isArray(urls)) return [];
  const prefijo = `${carpeta}/${userId}/`;
  return urls
    .slice(0, MAX_URLS_A_BORRAR)
    .map((url) => keyDesdeUrlPublica(String(url)))
    .filter((key) => key && key.startsWith(prefijo) && !key.includes(".."));
}

/**
 * POST /archivos/vehiculos  (admin) — multipart, campo "archivo".
 * Sube una foto de vehículo y devuelve su URL pública para guardarla en
 * imageUrls al crear o editar el vehículo.
 */
export async function subirFotoVehiculo(req, res) {
  if (!storageConfigurado()) return sinStorage(res);
  const formato = validarArchivo(req, res, IMAGENES, "Usa una imagen JPG, PNG o WEBP.");
  if (!formato) return;

  const key = nombreUnico(`vehicles/${req.usuario.id}`, formato.ext);
  await subir({ bucket: BUCKET_PUBLICO, key, cuerpo: req.file.buffer, tipo: formato.tipo });
  return res.status(201).json({ url: urlPublica(key), key });
}

/**
 * DELETE /archivos/vehiculos  (admin) — body { urls: string[] }
 * Borra fotos propias que ya no se usan (al quitar una foto o al abandonar el
 * formulario). Ignora URLs ajenas. Máximo 20 por llamada.
 */
export async function borrarFotosVehiculo(req, res) {
  if (!storageConfigurado()) return sinStorage(res);
  const keys = keysPropias(req.body?.urls, "vehicles", req.usuario.id);
  await borrar(BUCKET_PUBLICO, keys);
  return res.json({ borradas: keys.length });
}

/**
 * POST /archivos/avatar  (cualquier usuario) — multipart, campo "archivo".
 * Devuelve la URL pública; el perfil se actualiza aparte con PUT /perfil.
 */
export async function subirAvatar(req, res) {
  if (!storageConfigurado()) return sinStorage(res);
  const formato = validarArchivo(req, res, IMAGENES, "Usa una imagen JPG, PNG o WEBP.");
  if (!formato) return;

  const key = nombreUnico(`avatars/${req.usuario.id}`, formato.ext);
  await subir({ bucket: BUCKET_PUBLICO, key, cuerpo: req.file.buffer, tipo: formato.tipo });
  return res.status(201).json({ url: urlPublica(key) });
}

/**
 * DELETE /archivos/avatar  (cualquier usuario) — body { url }
 * Borra una foto de perfil anterior, solo si es suya y ya no es la actual.
 */
export async function borrarAvatar(req, res) {
  if (!storageConfigurado()) return sinStorage(res);
  const keys = keysPropias([req.body?.url], "avatars", req.usuario.id);
  if (keys.length > 0) {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.usuario.id },
      select: { avatarUrl: true },
    });
    if (usuario?.avatarUrl && keyDesdeUrlPublica(usuario.avatarUrl) === keys[0]) {
      return res.status(409).json({ error: "Esa es tu foto actual; cámbiala o quítala primero" });
    }
    await borrar(BUCKET_PUBLICO, keys);
  }
  return res.json({ borradas: keys.length });
}

/**
 * POST /archivos/comprobantes  (cliente) — multipart, campos "archivo" y
 * "reservationId". Solo para una reserva suya que esté por pagar.
 * Devuelve { path } para enviarlo como comprobantePath al informar el pago.
 */
export async function subirComprobante(req, res) {
  if (!storageConfigurado()) return sinStorage(res);
  const reservationId = String(req.body?.reservationId ?? "");
  const formato = validarArchivo(
    req,
    res,
    [...IMAGENES, "application/pdf"],
    "Usa una imagen (JPG, PNG, WEBP) o un PDF.",
  );
  if (!formato) return;

  const reserva = /^[0-9a-f-]{36}$/i.test(reservationId)
    ? await prisma.reserva.findFirst({
        where: { id: reservationId, clientId: req.usuario.id },
        select: { id: true, status: true },
      })
    : null;
  if (!reserva) return res.status(404).json({ error: "Reserva no encontrada" });
  if (reserva.status !== "pendiente_pago") {
    return res.status(409).json({ error: "Esta reserva no está pendiente de pago" });
  }

  // Misma forma que en Supabase ({cliente}/{reserva}/...), así los
  // comprobantes migrados conservan su comprobantePath.
  const key = nombreUnico(`${req.usuario.id}/${reserva.id}`, formato.ext);
  await subir({ bucket: BUCKET_PRIVADO, key, cuerpo: req.file.buffer, tipo: formato.tipo });
  return res.status(201).json({ path: key });
}

/**
 * GET /archivos/comprobantes/url?path=...  (token)
 * URL firmada de 10 minutos. Pueden verlo: el cliente que lo subió y el
 * dueño del vehículo de la reserva a la que pertenece el pago.
 */
export async function urlComprobante(req, res) {
  if (!storageConfigurado()) return sinStorage(res);
  const path = String(req.query?.path ?? "");
  if (!path || path.includes("..")) return res.status(400).json({ error: "Ruta no válida" });

  let permitido = path.startsWith(`${req.usuario.id}/`);
  if (!permitido) {
    const pago = await prisma.pago.findFirst({
      where: {
        comprobantePath: path,
        reserva: { vehiculo: { createdById: req.usuario.id } },
      },
      select: { id: true },
    });
    permitido = Boolean(pago);
  }
  // 404 y no 403: no revelar si el comprobante existe.
  if (!permitido) return res.status(404).json({ error: "Comprobante no encontrado" });

  return res.json({ url: await urlFirmada(path), expiraEn: 600 });
}
