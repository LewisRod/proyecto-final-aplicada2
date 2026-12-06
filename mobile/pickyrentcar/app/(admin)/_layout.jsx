import { Redirect, Stack } from "expo-router";
import useAuth from "../../context/AuthContext";
import { esAdmin } from "../../utils/roles.js";

// Panel del administrador: solo admin y superadmin.
export default function AdminStack() {
  const { token, user } = useAuth();
  if (!token) return <Redirect href="/(auth)/login" />;
  if (!esAdmin(user)) return <Redirect href="/(client)/(tabs)/home" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="editar-perfil" options={{ animation: "slide_from_bottom" }} />
    </Stack>
  );
}
