// Envío de correos. Dos formas:
//
// 1. API HTTPS de Brevo (la que se usa en Railway, que bloquea los puertos SMTP
//    en los planes Free/Hobby). Se activa con BREVO_API_KEY.
// 2. SMTP con nodemailer (Gmail con "contraseña de aplicación", Brevo SMTP...).
//    Se usa si no hay BREVO_API_KEY.
//
// .env:
//   BREVO_API_KEY=xkeysib-...            (clave API de Brevo, no la clave SMTP)
//   SMTP_HOST=smtp.gmail.com
//   SMTP_PORT=465
//   SMTP_USER=cuenta@gmail.com
//   SMTP_PASS=contraseña de aplicación de 16 letras
//   CORREO_REMITENTE="PickyRentCar <cuenta@gmail.com>"  (con Brevo: un remitente verificado)
import nodemailer from "nodemailer";

const BREVO_URL = "https://api.brevo.com/v3";

let transporte = null;

const claveBrevo = () => process.env.BREVO_API_KEY?.trim() || "";
const smtpConfigurado = () => Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());

export function correoConfigurado() {
  return Boolean(claveBrevo()) || smtpConfigurado();
}

function obtenerTransporte() {
  if (!transporte) {
    const puerto = Number(process.env.SMTP_PORT) || 465;
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: puerto,
      secure: puerto === 465, // 465 = TLS directo; 587 = STARTTLS
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporte;
}

/** "PickyRentCar <hola@x.com>" -> { name, email }. */
export function separarRemitente(remitente) {
  const coincide = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(remitente || "");
  if (coincide) {
    const nombre = coincide[1].trim();
    return nombre ? { name: nombre, email: coincide[2].trim() } : { email: coincide[2].trim() };
  }
  return { email: String(remitente || "").trim() };
}

async function llamarBrevo(ruta, opciones = {}) {
  const respuesta = await fetch(`${BREVO_URL}${ruta}`, {
    ...opciones,
    headers: { accept: "application/json", "content-type": "application/json", "api-key": claveBrevo() },
    signal: AbortSignal.timeout(15_000),
  });
  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => ({}));
    throw new Error(`Brevo respondió ${respuesta.status}: ${cuerpo.message || respuesta.statusText}`);
  }
  return respuesta.json().catch(() => ({}));
}

/** Envía un correo. Lanza un error si el servicio de correo lo rechaza. */
export async function enviarCorreo({ para, asunto, texto, html }) {
  if (!correoConfigurado()) throw new Error("El envío de correos no está configurado");
  const remitente = process.env.CORREO_REMITENTE || `PickyRentCar <${process.env.SMTP_USER}>`;

  if (claveBrevo()) {
    await llamarBrevo("/smtp/email", {
      method: "POST",
      body: JSON.stringify({
        sender: separarRemitente(remitente),
        to: [{ email: para }],
        subject: asunto,
        textContent: texto,
        htmlContent: html,
      }),
    });
    return;
  }

  await obtenerTransporte().sendMail({ from: remitente, to: para, subject: asunto, text: texto, html });
}

/** Comprueba las credenciales (clave API o usuario y contraseña SMTP) sin enviar nada. */
export async function verificarConexionCorreo() {
  if (claveBrevo()) {
    await llamarBrevo("/account");
    return "API de Brevo";
  }
  await obtenerTransporte().verify();
  return "SMTP";
}

const escapar = (valor) =>
  String(valor).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Correo con el código de 6 dígitos para restablecer la contraseña. */
export function correoRecuperacion({ nombre, codigo, minutos }) {
  const texto = [
    `Hola ${nombre}:`,
    "",
    "Recibimos una solicitud para restablecer la contraseña de tu cuenta de PickyRentCar.",
    "Escribe este código en la web o en la app para crear una nueva:",
    "",
    codigo,
    "",
    `Vence en ${minutos} minutos y solo sirve una vez.`,
    "Si no lo pediste, ignora este correo: tu contraseña no cambia.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
    <tr><td>
      <h1 style="font-size:20px;margin:0 0 16px">Restablece tu contraseña</h1>
      <p style="margin:0 0 12px">Hola ${escapar(nombre)}:</p>
      <p style="margin:0 0 20px">Recibimos una solicitud para restablecer la contraseña de tu cuenta de PickyRentCar. Escribe este código en la web o en la app:</p>
      <p style="margin:0 0 24px;padding:16px;background:#f4f4f5;border-radius:8px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:8px;font-family:'Courier New',monospace">${escapar(codigo)}</p>
      <p style="margin:0 0 12px;font-size:13px;color:#52525b">El código vence en ${minutos} minutos y solo sirve una vez.</p>
      <p style="margin:0;font-size:13px;color:#52525b">Si no lo pediste, ignora este correo: tu contraseña no cambia.</p>
    </td></tr>
  </table>
</body></html>`;

  return { asunto: `${codigo} es tu código para restablecer la contraseña`, texto, html };
}
