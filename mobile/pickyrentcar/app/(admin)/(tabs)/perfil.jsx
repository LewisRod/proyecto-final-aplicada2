import { useCallback, useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import AppButton from "../../../components/ui/AppButton";
import { theme } from "../../../constants/Theme";
import useAuth from "../../../context/AuthContext";
import { Card, Fila, confirmar } from "../../../components/admin/AdminUI";
import { getBusinessDetails } from "../../../services/api";

const { colors, status, fontSize, fontWeight, radius, spacing } = theme;

const ROLES = { admin: "Administrador", superadmin: "Super administrador" };

export default function AdminPerfil() {
  const { user, logout, refreshSession } = useAuth();
  const [fotoFallida, setFotoFallida] = useState(false);

  // Empresa y cuenta bancaria: solo las tiene el admin (dueño de flota).
  const esDueno = user?.rol === "admin";
  const { data: negocio, refetch: recargarNegocio } = useQuery({
    queryKey: ["admin", "negocio"],
    queryFn: getBusinessDetails,
    enabled: esDueno,
  });

  // El usuario guardado puede estar viejo (p. ej. cambió la foto o el teléfono
  // en la web): se actualiza la sesión cada vez que se abre el perfil.
  useFocusEffect(
    useCallback(() => {
      refreshSession();
      if (esDueno) recargarNegocio();
    }, [refreshSession, esDueno, recargarNegocio])
  );

  const avatarUrl = user?.avatarUrl;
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
      <ScrollView contentContainerStyle={s.contenido}>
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
        {esDueno && negocio ? (
          <>
            {!negocio.numeroCuenta && (
              <View style={s.aviso}>
                <Ionicons name="warning-outline" size={20} color={status.pendientePago.text} />
                <Text style={s.avisoTexto}>
                  Falta tu cuenta bancaria: tus clientes no ven a dónde transferir. Agrégala en
                  Editar perfil.
                </Text>
              </View>
            )}
            <Card>
              <Fila etiqueta="Empresa" valor={negocio.nombreEmpresa || "—"} />
              <Fila etiqueta="Banco" valor={negocio.banco || "—"} />
              <Fila etiqueta="Titular" valor={negocio.titularCuenta || "—"} />
              <Fila etiqueta="Cuenta" valor={negocio.numeroCuenta || "—"} />
              <Fila etiqueta="Tipo" valor={negocio.tipoCuenta || "—"} />
            </Card>
          </>
        ) : null}
        <AppButton
          title="Editar perfil"
          icon="pencil"
          isDark={false}
          onAction={() => router.push("/(admin)/editar-perfil")}
        />
        <AppButton
          title="Contraseña"
          icon="lock"
          isDark={false}
          onAction={() => router.push("/cambiar-password")}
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
      </ScrollView>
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
  aviso: {
    flexDirection: "row",
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: status.pendientePago.border,
    backgroundColor: status.pendientePago.bg,
  },
  avisoTexto: { flex: 1, fontSize: fontSize.sm, color: status.pendientePago.text },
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
