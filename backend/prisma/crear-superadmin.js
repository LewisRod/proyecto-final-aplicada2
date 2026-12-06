// Convierte en super administrador a un usuario ya registrado.
//
//   node prisma/crear-superadmin.js correo@ejemplo.com
//
// Nadie puede registrarse como superadmin por el API: la cuenta se crea con
// el registro normal (queda como cliente) y luego se promueve con este script,
// que solo puede correr quien tiene acceso al .env de la base.
import "dotenv/config";

import prisma from "../src/db.js";

const email = String(process.argv[2] ?? "").trim().toLowerCase();

async function main() {
  if (!email) {
    console.log("Uso: node prisma/crear-superadmin.js correo@ejemplo.com");
    process.exitCode = 1;
    return;
  }

  const usuario = await prisma.usuario.findUnique({
    where: { email },
    select: { id: true, nombre: true, rol: true, _count: { select: { vehiculos: true } } },
  });

  if (!usuario) {
    console.log(`No existe un usuario con el correo ${email}. Regístralo primero en la app.`);
    process.exitCode = 1;
    return;
  }
  if (usuario.rol === "superadmin") {
    console.log(`${usuario.nombre} ya es super administrador.`);
    return;
  }
  if (usuario._count.vehiculos > 0) {
    // Un superadmin no pasa soloAdmin: perdería acceso a su flota.
    console.log(
      `${usuario.nombre} es dueño de ${usuario._count.vehiculos} vehículo(s). ` +
        "Usa otra cuenta para el super administrador.",
    );
    process.exitCode = 1;
    return;
  }

  await prisma.usuario.update({ where: { id: usuario.id }, data: { rol: "superadmin" } });
  console.log(`Listo: ${usuario.nombre} (${email}) ahora es super administrador (antes: ${usuario.rol}).`);
}

main()
  .catch((error) => {
    console.error("Falló:", String(error.message).replace(/postgres(ql)?:\/\/\S+/g, "<url>"));
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
