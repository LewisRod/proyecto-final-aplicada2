// Archivos en Neon Object Storage (API compatible con S3).
//
// Dos buckets:
// - STORAGE_BUCKET_PUBLICO (acceso public_read): fotos de vehículos y de perfil.
//   Se leen con una URL pública fija, sin firmar.
// - STORAGE_BUCKET_PRIVADO (acceso private): comprobantes de pago. Solo se
//   leen con una URL firmada que caduca (ver urlFirmada).
//
// Variables (.env): AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_ACCESS_KEY_ID,
// AWS_SECRET_ACCESS_KEY, STORAGE_BUCKET_PUBLICO, STORAGE_BUCKET_PRIVADO.
import crypto from "node:crypto";

import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const ENDPOINT = process.env.AWS_ENDPOINT_URL_S3?.replace(/\/+$/, "");

export const BUCKET_PUBLICO = process.env.STORAGE_BUCKET_PUBLICO || "pickyrentcar-publico";
export const BUCKET_PRIVADO = process.env.STORAGE_BUCKET_PRIVADO || "pickyrentcar-comprobantes";

export const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-2",
  endpoint: ENDPOINT,
  forcePathStyle: true, // Neon solo admite path-style
  // Recomendado por Neon para que las peticiones firmadas no lleven checksums
  // que el servidor no espera.
  requestChecksumCalculation: "WHEN_REQUIRED",
});

export function storageConfigurado() {
  return Boolean(
    ENDPOINT && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY,
  );
}

/** URL pública (sin firma) de un objeto del bucket público. */
export function urlPublica(key) {
  const ruta = key.split("/").map(encodeURIComponent).join("/");
  return `${ENDPOINT}/${BUCKET_PUBLICO}/${ruta}`;
}

/**
 * Inverso de urlPublica: devuelve la key si la URL es de nuestro bucket
 * público, o null si es de otro sitio (Supabase, Google…).
 */
export function keyDesdeUrlPublica(url) {
  if (!url || !ENDPOINT) return null;
  const prefijo = `${ENDPOINT}/${BUCKET_PUBLICO}/`;
  if (!url.startsWith(prefijo)) return null;
  try {
    return decodeURIComponent(url.slice(prefijo.length).split("?")[0]);
  } catch {
    return null;
  }
}

export async function subir({ bucket, key, cuerpo, tipo }) {
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: cuerpo,
      ContentType: tipo,
      CacheControl: bucket === BUCKET_PUBLICO ? "public, max-age=31536000, immutable" : undefined,
    }),
  );
}

export async function existe(bucket, key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (error) {
    if (error?.$metadata?.httpStatusCode === 404) return false;
    throw error;
  }
}

/** Borra varias keys de un bucket (máx. 1000 por llamada). */
export async function borrar(bucket, keys) {
  if (keys.length === 0) return;
  await s3.send(
    new DeleteObjectsCommand({
      Bucket: bucket,
      Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
    }),
  );
}

/** URL temporal para leer un objeto privado (por defecto 10 minutos). */
export function urlFirmada(key, segundos = 600) {
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET_PRIVADO, Key: key }), {
    expiresIn: segundos,
  });
}

/** Nombre único para un archivo nuevo: {prefijo}/{timestamp}-{aleatorio}.{ext} */
export function nombreUnico(prefijo, ext) {
  return `${prefijo}/${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
}

// Firmas de los formatos permitidos. El tipo que manda el navegador no es
// fiable, así que se mira el contenido real del archivo.
const FIRMAS = [
  { tipo: "image/jpeg", ext: "jpg", es: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    tipo: "image/png",
    ext: "png",
    es: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    tipo: "image/webp",
    ext: "webp",
    es: (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP",
  },
  { tipo: "application/pdf", ext: "pdf", es: (b) => b.toString("ascii", 0, 5) === "%PDF-" },
];

/** Detecta el formato por su contenido. Devuelve { tipo, ext } o null. */
export function detectarFormato(buffer, permitidos) {
  if (!buffer || buffer.length < 12) return null;
  const formato = FIRMAS.find((f) => permitidos.includes(f.tipo) && f.es(buffer));
  return formato ? { tipo: formato.tipo, ext: formato.ext } : null;
}
