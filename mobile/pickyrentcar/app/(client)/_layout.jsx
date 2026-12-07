import { Redirect, Stack } from "expo-router";
import useAuth from "../../context/AuthContext";
import { esAdmin, rutaInicio } from "../../utils/roles.js";

export default function ClientStack() {
  const { token, user, isCheckingSession } = useAuth();
  // Sin sesión no se entra; mientras se comprueba, decide la pantalla de inicio.
  if (!token) return <Redirect href={isCheckingSession ? "/" : "/(auth)/login"} />;
  // Un administrador no usa las pantallas de cliente (el API le responde 403).
  if (esAdmin(user)) return <Redirect href={rutaInicio(user)} />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="booking/[id]/index" />
      <Stack.Screen name="form/index" />
      <Stack.Screen name="payment/index" />
      <Stack.Screen name="payment/[id]/index" />
      <Stack.Screen name="vehicle/[id]/index" />
    </Stack>
  );
}