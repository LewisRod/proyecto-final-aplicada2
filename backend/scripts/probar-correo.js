// Comprueba la configuración de correo del .env (API de Brevo o SMTP) y envía un correo de prueba.
//
//   node scripts/probar-correo.js destino@ejemplo.com
import "dotenv/config";

import { correoConfigurado, enviarCorreo, verificarConexionCorreo } from "../src/lib/correo.js";

const destino = process.argv[2];

if (!correoConfigurado()) {
  console.log("Falta BREVO_API_KEY, o SMTP_USER y SMTP_PASS, en el .env");
  process.exit(1);
}

try {
  const via = await verificarConexionCorreo();
  console.log(`Conexión correcta por ${via} (credenciales aceptadas).`);
  if (destino) {
    await enviarCorreo({
      para: destino,
      asunto: "Prueba de correo de PickyRentCar",
      texto: "Si lees esto, el envío de correos del API funciona.",
      html: "<p>Si lees esto, el envío de correos del API funciona.</p>",
    });
    console.log(`Correo de prueba enviado a ${destino}.`);
  }
} catch (error) {
  console.log("Falló:", error.message);
  if (/Invalid login|Username and Password not accepted/i.test(error.message)) {
    console.log("Revisa SMTP_USER y SMTP_PASS (con Brevo: el login …@smtp-brevo.com y la clave SMTP).");
  }
  process.exit(1);
}
