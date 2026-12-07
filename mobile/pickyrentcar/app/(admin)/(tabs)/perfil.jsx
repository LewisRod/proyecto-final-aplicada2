import { useEffect, useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import AppButton from "../../../components/ui/AppButton";
import { theme } from "../../../constants/Theme";
import useAuth from "../../../context/AuthContext";
import { Card, Fila, confirmar } from "../../../components/admin/AdminUI";
import { getCurrentAccount } from "../../../services/api";

const { colors, fontSize, fontWeight, radius, spacing } = theme;

const ROLES = { admin: "Administrador", superadmin: "Super administrador" };

export default function AdminPerfil() {
  const { user, logout, updateUser } = useAuth();
  const [fotoFallida, setFotoFallida] = useState(false);

  // El usuario guardado al iniciar sesión puede estar viejo (p. ej. cambió la
  // foto en la web): se piden los datos actuales y se actualiza la sesión.
  const cuenta = useQuery({
    queryKey: ["admin", "cuenta"],
    queryFn: getCurrentAccount,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const actual = cuenta.data?.usuario;
  useEffect(() => {
    if (actual && (actual.avatarUrl !== user?.avatarUrl || actual.nombre !== user?.nombre)) {
      updateUser({ nombre: actual.nombre, avatarUrl: actual.avatarUrl, telefono: actual.telefono });
    }
  }, [actual?.avatarUrl, actual?.nombre]);

  const avatarUrl = actual?.avatarUrl ?? user?.avatarUrl;
  useEffect(() => setFotoFallida(false), [avatarUrl]);
  const iniciales = (user?.nombre || user?.email || "A")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <View style={s.contenido}>
        <View style={s.cabecera}>
          <View style={s.avatar}>
            {avatarUrl && !fotoFallida ? (
              <Image source={{ uri: avatarUrl }} style={s.avatarImg} onError={() => setFotoFallida(true)} />
            ) : (
              <Text style={s.avatarText}>{iniciales}</Text>
            )}
          </View>
          <Text style={s.nombre}>{user?.nombre ?? "Administrador"}</Text>
          <Text style={s.rol}>{ROLES[user?.rol] ?? user?.rol}</Text>
        </View>
        <Card>
          <Fila etiqueta="Correo" valor={user?.email ?? "—"} />
          {user?.telefono ? <Fila etiqueta="Teléfono" valor={user.telefono} /> : null}
        </Card>
        <AppButton
          title="Editar perfil"
          icon="pencil"
          isDark={false}
          onAction={() => router.push("/(admin)/editar-perfil")}
        />
        <Text style={s.nota}>
          {user?.rol === "superadmin"
            ? "Para ver todos los usuarios del sistema y cambiar sus roles, usa el panel web."
            : "Para crear o editar vehículos, ver reportes y clientes, usa el panel web."}
        </Text>
        <TouchableOpacity
          style={s.salir}
          activeOpacity={0.85}
          onPress={() => confirmar("Cerrar sesión", "¿Quieres salir de tu cuenta?", logout, "Salir")}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.destructive} />
          <Text style={s.salirText}>Cerrar sesión</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  contenido: { padding: spacing[4], gap: spacing[4] },
  cabecera: { alignItems: "center", gap: spacing[1], marginTop: spacing[4] },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[2],
    overflow: "hidden",
  },
  avatarImg: { width: "100%", height: "100%" },
  avatarText: { color: colors.white, fontSize: fontSize.xl, fontWeight: fontWeight.bold },
  nombre: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.foreground },
  rol: { fontSize: fontSize.sm, color: colors.sidebarPrimary, fontWeight: fontWeight.semibold },
  nota: { fontSize: fontSize.sm, color: colors.mutedForeground, textAlign: "center" },
  salir: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    minHeight: 48,
    borderRadius: radius["4xl"],
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
  },
  salirText: { color: colors.destructive, fontWeight: fontWeight.semibold, fontSize: fontSize.sm },
});
