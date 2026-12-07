import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Redirect, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import AppButton from "../components/ui/AppButton";
import AppTextInput from "../components/ui/AppTextInput";
import { theme } from "../constants/Theme";
import useAuth from "../context/AuthContext";
import { changePassword, getCurrentAccount } from "../services/api";
import { validarPasswordNueva } from "../utils/validation.js";

const { colors, status, spacing, fontSize, fontWeight, radius } = theme;

/** Cambiar la contraseña, o crearla si la cuenta solo entra con Google. */
export default function CambiarPassword() {
  const { token, updateToken } = useAuth();
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [errores, setErrores] = useState({});
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Solo /auth/session dice si la cuenta ya tiene contraseña.
  const cuenta = useQuery({
    queryKey: ["cuenta", "password"],
    queryFn: getCurrentAccount,
    enabled: Boolean(token),
    staleTime: 0,
    gcTime: 0,
  });
  const tienePassword = cuenta.data?.usuario?.tienePassword;
  const titulo = tienePassword === false ? "Crear contraseña" : "Cambiar contraseña";

  if (!token) return <Redirect href="/(auth)/login" />;

  const volver = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const guardar = async () => {
    const nuevos = {};
    if (tienePassword && !actual) nuevos.actual = "Ingresa tu contraseña actual";
    const errorNueva = validarPasswordNueva(nueva);
    if (errorNueva) nuevos.nueva = errorNueva;
    else if (nueva !== confirmar) nuevos.confirmar = "Las contraseñas no coinciden.";
    setErrores(nuevos);
    setError("");
    if (Object.keys(nuevos).length) return;

    setGuardando(true);
    try {
      const data = await changePassword({ actual: tienePassword ? actual : undefined, nueva });
      await updateToken(data.token);
      Alert.alert("Listo", data.mensaje);
      volver();
    } catch (e) {
      setError(
        e?.status === 429
          ? "Hiciste muchos intentos. Espera unos minutos e inténtalo de nuevo."
          : e?.message || "No se pudo guardar la contraseña.",
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={s.pantalla} edges={["top", "bottom"]}>
      <View style={s.cabecera}>
        <TouchableOpacity onPress={volver} hitSlop={8} style={s.atras} disabled={guardando}>
          <MaterialIcons name="arrow-back" size={22} color={colors.slate900} />
        </TouchableOpacity>
        <Text style={s.cabeceraTitulo}>{titulo}</Text>
        <View style={s.atras} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
          {cuenta.isLoading ? (
            <ActivityIndicator style={{ marginTop: spacing[10] }} color={colors.primary} />
          ) : cuenta.isError ? (
            <View style={s.centro}>
              <Text style={s.texto}>No pudimos cargar tu cuenta.</Text>
              <AppButton title="Reintentar" onAction={() => cuenta.refetch()} isDark={false} />
            </View>
          ) : (
            <>
              <Text style={s.texto}>
                {tienePassword
                  ? "Al cambiarla se cierran tus sesiones en otros dispositivos."
                  : "Tu cuenta entra con Google. Crea una contraseña para entrar también con tu correo."}
              </Text>

              <View style={s.formulario}>
                {tienePassword && (
                  <AppTextInput
                    label="CONTRASEÑA ACTUAL"
                    leftIcon="lock-outline"
                    secureTextEntry
                    autoCapitalize="none"
                    value={actual}
                    onChangeText={setActual}
                    error={errores.actual}
                  />
                )}
                <AppTextInput
                  label="CONTRASEÑA NUEVA"
                  leftIcon="lock-outline"
                  secureTextEntry
                  autoCapitalize="none"
                  value={nueva}
                  onChangeText={setNueva}
                  error={errores.nueva}
                />
                <AppTextInput
                  label="CONFIRMAR CONTRASEÑA"
                  leftIcon="lock-outline"
                  secureTextEntry
                  autoCapitalize="none"
                  value={confirmar}
                  onChangeText={setConfirmar}
                  error={errores.confirmar}
                />
              </View>

              {!!error && (
                <View style={s.errorCaja}>
                  <Text style={s.errorTexto}>{error}</Text>
                </View>
              )}

              <AppButton title={titulo} onAction={guardar} isLoading={guardando} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.sidebar },
  cabecera: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  atras: { width: 32 },
  cabeceraTitulo: { fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.slate900 },
  contenido: { padding: spacing[4], gap: spacing[5], paddingBottom: spacing[10] },
  centro: { alignItems: "center", gap: spacing[3], marginTop: spacing[10] },
  texto: { fontSize: fontSize.sm, lineHeight: 20, color: colors.mutedForeground },
  formulario: {
    gap: spacing[4],
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  errorCaja: {
    padding: spacing[3],
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: status.cancelada.border,
    backgroundColor: status.cancelada.bg,
  },
  errorTexto: { fontSize: fontSize.sm, color: status.cancelada.text },
});
