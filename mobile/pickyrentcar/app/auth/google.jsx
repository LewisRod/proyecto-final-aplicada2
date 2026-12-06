import { Redirect } from "expo-router";

// Dirección a la que el API devuelve la app después de Google
// (exp://.../--/auth/google o pickyrentcar://auth/google).
// El resultado lo procesa handleGoogle en AuthContext; si Android abre esta
// ruta, se manda al inicio, que decide entre login y home según la sesión.
export default function GoogleRedirect() {
  return <Redirect href="/" />;
}
