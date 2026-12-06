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
// ---------------------------------------------------------------------------
// Flujo por navegador (app móvil en Expo Go): el API redirige a Google, Google
// vuelve a /auth/google/callback con un "code" y el API lo cambia por el ID
// token. Aquí SÍ hace falta el Client Secret del cliente web.
//
// .env: GOOGLE_CLIENT_SECRET=...   API_PUBLIC_URL=https://tu-api.up.railway.app
// ---------------------------------------------------------------------------

/** El Client ID web: el primero de GOOGLE_CLIENT_IDS. */
const clientIdWeb = () => clientIdsGoogle()[0];

export function flujoNavegadorConfigurado() {
  return Boolean(clientIdWeb() && process.env.GOOGLE_CLIENT_SECRET?.trim() && process.env.API_PUBLIC_URL?.trim());
}

/** URL a la que Google devuelve al usuario (debe estar registrada en Google Cloud). */
export function urlCallbackGoogle() {
  return `${process.env.API_PUBLIC_URL.replace(/\/+$/, "")}/auth/google/callback`;
}

const clienteWeb = () =>
  new OAuth2Client(clientIdWeb(), process.env.GOOGLE_CLIENT_SECRET, urlCallbackGoogle());

/** URL de la pantalla de Google para elegir la cuenta. */
export function urlAutorizacionGoogle(state) {
  return clienteWeb().generateAuthUrl({
    scope: ["openid", "email", "profile"],
    state,
    prompt: "select_account",
  });
}

/** Cambia el "code" que devuelve Google por el ID token. */
export async function idTokenDesdeCodigo(code) {
  const { tokens } = await clienteWeb().getToken(code);
  if (!tokens.id_token) throw new Error("Google no devolvió el ID token");
  return tokens.id_token;
}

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
