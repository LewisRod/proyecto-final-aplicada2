// Qué parte de la app ve cada rol.
export const esAdmin = (user) => user?.rol === "admin" || user?.rol === "superadmin";
export const esSuperadmin = (user) => user?.rol === "superadmin";

/** Pantalla de inicio según el rol del usuario. */
export const rutaInicio = (user) =>
  esSuperadmin(user)
    ? "/(admin)/(tabs)/solicitudes"
    : esAdmin(user)
      ? "/(admin)/(tabs)/reservas"
      : "/(client)/(tabs)/home";
