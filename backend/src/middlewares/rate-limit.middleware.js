import { ipKeyGenerator, rateLimit } from "express-rate-limit";

import { errorPeticion } from "../utils/transacciones.js";

const MINUTO = 60 * 1000;

const porIp = (req) => `ip:${ipKeyGenerator(req.ip)}`;

// Contar también por correo evita que varias IPs ataquen la misma cuenta.
// Se normaliza igual que validarEmail, que corre después de este middleware.
const porEmail = (req) => {
  const email = req.body?.email;
  return typeof email === "string" && email.trim()
    ? `email:${email.trim().toLowerCase().slice(0, 100)}`
    : porIp(req);
};

// Solo para rutas con token (verificarToken ya corrió).
const porUsuario = (req) => `user:${req.usuario?.id ?? porIp(req)}`;

/**
 * Crea un limitador. Al pasarse del límite responde 429 con el formato de
 * error del resto de la API y la cabecera Retry-After.
 * `soloFallos`: los intentos exitosos no cuentan (login correcto no gasta cupo).
 */
export const crearLimitador = ({ minutos, limite, clave, soloFallos = false }) =>
  rateLimit({
    windowMs: minutos * MINUTO,
    limit: limite,
    keyGenerator: clave,
    skipSuccessfulRequests: soloFallos,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    // Las claves propias ya manejan IPv6 con ipKeyGenerator.
    validate: { keyGeneratorIpFallback: false },
    handler: (req, res, next, opciones) => {
      const reinicio = req.rateLimit?.resetTime;
      const ms = reinicio ? reinicio.getTime() - Date.now() : opciones.windowMs;
      const espera = Math.max(1, Math.ceil(ms / MINUTO));
      next(errorPeticion(429, `Demasiados intentos. Intenta de nuevo en ${espera} minuto${espera === 1 ? "" : "s"}.`));
    },
  });

// Una IP puede ser un aula, una oficina o una red móvil compartida: los
// límites por IP son holgados. El que protege cada cuenta es el de por correo.

// Login y Google: 30 fallos cada 15 min por IP y 10 por correo.
export const limiteLoginIp = crearLimitador({ minutos: 15, limite: 30, clave: porIp, soloFallos: true });
export const limiteLoginEmail = crearLimitador({ minutos: 15, limite: 10, clave: porEmail, soloFallos: true });

// Registro: 30 por hora por IP (cuentan todas las peticiones).
export const limiteRegistro = crearLimitador({ minutos: 60, limite: 30, clave: porIp });

// Recuperar y restablecer contraseña: 15 por 15 min por IP.
export const limiteRecuperacion = crearLimitador({ minutos: 15, limite: 15, clave: porIp });

// Cambiar contraseña con sesión: adivinar la "actual" desde un token robado.
export const limiteCambioPassword = crearLimitador({
  minutos: 15,
  limite: 10,
  clave: porUsuario,
  soloFallos: true,
});
