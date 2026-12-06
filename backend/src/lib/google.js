// Verificación del "ID token" de Google (Sign in with Google).
//
// El frontend (web o móvil) obtiene de Google un ID token: un JWT firmado por
// Google. Aquí se comprueba la firma con las claves públicas de Google y que
// el token fue emitido para NUESTRA app (audience = nuestros Client ID).
// No hace falta el Client Secret.
//
// .env: GOOGLE_CLIENT_IDS=id-web.apps.googleusercontent.com,id-android...,id-ios...
import { OAuth2Client } from "google-auth-library";

const cliente = new OAuth2Client();

export function clientIdsGoogle() {
  return String(process.env.GOOGLE_CLIENT_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

/**
 * Devuelve { googleId, email, emailVerificado, nombre, foto } o lanza un
 * error si el token es falso, venció o es de otra app.
 */
export async function verificarCredencialGoogle(credential) {
  const ticket = await cliente.verifyIdToken({
    idToken: credential,
    audience: clientIdsGoogle(),
  });
  const p = ticket.getPayload();
  return {
    googleId: p.sub,
    email: String(p.email ?? "").toLowerCase(),
    emailVerificado: p.email_verified === true,
    nombre: p.name ?? null,
    foto: p.picture ?? null,
  };
}
