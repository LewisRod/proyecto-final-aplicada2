import prisma from "../db.js";

// Repetir si otra petición modificó los datos leídos por la transacción.
export const ejecutarTransaccion = async (operacion) => {
  for (let intento = 0; intento < 3; intento++) {
    try {
      return await prisma.$transaction(operacion, {
        isolationLevel: "Serializable",
      });
    } catch (error) {
      const codigoPg = error.meta?.driverAdapterError?.cause?.originalCode ?? error.code;
      if (codigoPg === "23P01" || error.message?.includes("reservations_no_overlap")) {
        throw errorPeticion(409, "El vehículo no está disponible en las fechas solicitadas");
      }
      if (!["P2034", "P2002"].includes(error.code)) throw error;
      if (intento === 2) {
        throw errorPeticion(409, "Hubo otra operación simultánea. Intenta nuevamente");
      }
    }
  }
};

export const errorPeticion = (status, mensaje) =>
  Object.assign(new Error(mensaje), { status });
