// Mismas reglas que el servidor (backend/src/middlewares/auth.middleware.js).
// Validar aquí solo ahorra una ida al servidor: el servidor vuelve a validar.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const MAX_NOMBRE = 100;
const MAX_EMAIL = 100;
const MAX_PASSWORD_BYTES = 72; // bcrypt ignora lo que pase de 72 bytes

// Cuenta bytes UTF-8 sin depender de Buffer (no existe en React Native).
const bytesUtf8 = (texto) => encodeURIComponent(texto).replace(/%[A-F\d]{2}/g, "x").length;

export const validarNombre = (nombre) => {
  const limpio = String(nombre ?? "").trim();
  if (limpio.length < 2) return "El nombre debe tener al menos 2 caracteres";
  if (limpio.length > MAX_NOMBRE) return `El nombre no puede superar los ${MAX_NOMBRE} caracteres`;
  return null;
};

export const validarEmail = (email) => {
  const limpio = String(email ?? "").trim();
  if (!EMAIL_REGEX.test(limpio)) return "Ingresa un correo válido";
  if (limpio.length > MAX_EMAIL) return `El correo no puede superar los ${MAX_EMAIL} caracteres`;
  return null;
};

/** Para registrar o crear una contraseña nueva. */
export const validarPasswordNueva = (password) => {
  const texto = String(password ?? "");
  if (!PASSWORD_REGEX.test(texto)) {
    return "La contraseña debe tener al menos 8 caracteres, con mayúscula, minúscula y número";
  }
  if (bytesUtf8(texto) > MAX_PASSWORD_BYTES) return "La contraseña es demasiado larga";
  return null;
};

/** Para iniciar sesión: solo exige que no esté vacía (puede ser una cuenta antigua). */
export const validarPasswordLogin = (password) =>
  String(password ?? "") === "" ? "Ingresa tu contraseña" : null;

/** Primer error de una lista de [campo, mensaje]: { campo: mensaje } o null. */
export const juntarErrores = (errores) => {
  const hay = Object.entries(errores).filter(([, mensaje]) => mensaje);
  return hay.length ? Object.fromEntries(hay) : null;
};

/**
 * Teléfono como se pide al reservar: solo dígitos, 10 en total (809/829/849 + 7).
 * Acepta lo guardado antes con formato ("809-555-0101", "+1 809 …").
 */
export const soloDigitosTelefono = (texto) => {
  let digitos = String(texto ?? "").replace(/\D/g, "");
  if (digitos.length === 11 && digitos.startsWith("1")) digitos = digitos.slice(1);
  return digitos.slice(0, 10);
};

/** Vacío vale (quita el teléfono); si hay algo, deben ser 10 dígitos. */
export const validarTelefono = (telefono) => {
  const digitos = String(telefono ?? "");
  if (!digitos) return null;
  return digitos.length === 10 ? null : "El teléfono debe tener 10 dígitos.";
};
