// Envío de correos por SMTP (nodemailer). Configurado para Gmail con una
// "contraseña de aplicación" (no la contraseña normal de la cuenta).
//
// .env:
//   SMTP_HOST=smtp.gmail.com
//   SMTP_PORT=465
//   SMTP_USER=cuenta@gmail.com
//   SMTP_PASS=contraseña de aplicación de 16 letras
//   CORREO_REMITENTE="PickyRentCar <cuenta@gmail.com>"
import nodemailer from "nodemailer";

let transporte = null;

export function correoConfigurado() {
  return Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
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

/** Envía un correo. Lanza un error si el servidor SMTP lo rechaza. */
export async function enviarCorreo({ para, asunto, texto, html }) {
  if (!correoConfigurado()) throw new Error("El envío de correos no está configurado");
  const remitente = process.env.CORREO_REMITENTE || `PickyRentCar <${process.env.SMTP_USER}>`;
  await obtenerTransporte().sendMail({ from: remitente, to: para, subject: asunto, text: texto, html });
}

/** Comprueba usuario y contraseña SMTP sin enviar nada. */
export async function verificarConexionCorreo() {
  await obtenerTransporte().verify();
}

const escapar = (valor) =>
  String(valor).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Correo con el enlace para restablecer la contraseña. */
export function correoRecuperacion({ nombre, enlace, minutos }) {
  const texto = [
    `Hola ${nombre}:`,
    "",
    "Recibimos una solicitud para restablecer la contraseña de tu cuenta de PickyRentCar.",
    `Abre este enlace para crear una nueva (vence en ${minutos} minutos y solo sirve una vez):`,
    "",
    enlace,
    "",
    "Si no lo pediste, ignora este correo: tu contraseña no cambia.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
    <tr><td>
      <h1 style="font-size:20px;margin:0 0 16px">Restablece tu contraseña</h1>
      <p style="margin:0 0 12px">Hola ${escapar(nombre)}:</p>
      <p style="margin:0 0 20px">Recibimos una solicitud para restablecer la contraseña de tu cuenta de PickyRentCar.</p>
      <p style="margin:0 0 24px"><a href="${escapar(enlace)}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Crear nueva contraseña</a></p>
      <p style="margin:0 0 12px;font-size:13px;color:#52525b">El enlace vence en ${minutos} minutos y solo sirve una vez.</p>
      <p style="margin:0;font-size:13px;color:#52525b">Si no lo pediste, ignora este correo: tu contraseña no cambia.</p>
    </td></tr>
  </table>
</body></html>`;

  return { asunto: "Restablece tu contraseña de PickyRentCar", texto, html };
}
