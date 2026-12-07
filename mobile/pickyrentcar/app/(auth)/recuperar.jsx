import { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { router, useLocalSearchParams } from "expo-router";
import AppTextInput from "../../components/ui/AppTextInput.jsx";
import AppButton from "../../components/ui/AppButton.jsx";
import { theme } from "../../constants/Theme.js";
import { validarEmail } from "../../utils/validation.js";
import { requestPasswordReset } from "../../services/api";

const { colors, status, fontFamily, fontSize, fontWeight, radius, shadows, spacing } = theme;

/** Pide el correo con el enlace para restablecer la contraseña. */
export default function RecuperarPassword() {
  const parametros = useLocalSearchParams();
  const [email, setEmail] = useState(String(parametros.email ?? ""));
  const [errorCampo, setErrorCampo] = useState(null);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const volver = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/login");
  };

  const enviar = async () => {
    const invalido = validarEmail(email);
    setErrorCampo(invalido);
    setError(null);
    if (invalido) return;

    setEnviando(true);
    try {
      await requestPasswordReset(email.trim().toLowerCase());
      setEnviado(true);
    } catch (e) {
      setError(
        e?.status === 429
          ? "Hiciste muchas solicitudes. Espera unos minutos e inténtalo de nuevo."
          : e?.message || "No se pudo enviar el correo. Inténtalo de nuevo.",
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <SafeAreaView style={s.container}>
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity style={s.volver} onPress={volver} hitSlop={8}>
          <MaterialIcons name="arrow-back" size={20} color={colors.foreground} />
          <Text style={s.volverTexto}>Iniciar sesión</Text>
        </TouchableOpacity>

        <View style={s.card}>
          {enviado ? (
            <View style={s.listo}>
              <View style={s.listoIcono}>
                <MaterialIcons name="mark-email-read" size={28} color={status.activa.text} />
              </View>
              <Text style={s.title}>Revisa tu correo</Text>
              <Text style={s.subtitle}>
                Si {email.trim()} tiene una cuenta, te enviamos un enlace para crear una
                contraseña nueva. Vence en 30 minutos; si no lo ves, revisa la carpeta de spam.
              </Text>
              <AppButton title="Volver a iniciar sesión" onAction={volver} />
            </View>
          ) : (
            <>
              <View>
                <Text style={s.title}>¿Olvidaste tu contraseña?</Text>
                <Text style={s.subtitle}>
                  Escribe el correo de tu cuenta y te enviaremos un enlace para crear una nueva.
                </Text>
              </View>

              <AppTextInput
                label="CORREO ELECTRÓNICO"
                placeholder="nombre@empresa.com"
                leftIcon="mail-outline"
                value={email}
                error={errorCampo}
                onChangeText={(texto) => {
                  setEmail(texto);
                  if (errorCampo) setErrorCampo(null);
                  if (error) setError(null);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              {error && (
                <View style={s.errorBox}>
                  <Text style={s.errorText}>{error}</Text>
                </View>
              )}

              <AppButton title="Enviar enlace" isLoading={enviando} onAction={enviar} />
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.mutedBg30 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[8],
    gap: spacing[4],
  },
  volver: { flexDirection: "row", alignItems: "center", gap: spacing[2], alignSelf: "flex-start" },
  volverTexto: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.foreground,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[6],
    gap: spacing[5],
    ...shadows.md,
  },
  title: {
    fontFamily: fontFamily.heading,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.semibold,
    color: colors.cardForeground,
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    lineHeight: 20,
    color: colors.mutedForeground,
  },
  listo: { gap: spacing[3] },
  listoIcono: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    backgroundColor: status.activa.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBox: {
    backgroundColor: status.cancelada.bg,
    borderWidth: 1,
    borderColor: status.cancelada.border,
    borderRadius: radius.lg,
    padding: spacing[3],
  },
  errorText: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: status.cancelada.text,
    textAlign: "center",
  },
});
