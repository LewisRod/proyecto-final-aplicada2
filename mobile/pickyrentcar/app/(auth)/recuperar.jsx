import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { router, useLocalSearchParams } from "expo-router";
import AppTextInput from "../../components/ui/AppTextInput.jsx";
import AppButton from "../../components/ui/AppButton.jsx";
import { theme } from "../../constants/Theme.js";
import { validarEmail, validarPasswordNueva } from "../../utils/validation.js";
import { requestPasswordReset, resetPassword } from "../../services/api";

const { colors, status, fontFamily, fontSize, fontWeight, radius, shadows, spacing } = theme;

const ESPERA_REENVIO = 60;

/**
 * Recuperar la contraseña en dos pasos: el correo recibe un código de 6
 * dígitos y aquí mismo se escribe junto con la contraseña nueva.
 */
export default function RecuperarPassword() {
  const parametros = useLocalSearchParams();
  const [paso, setPaso] = useState("correo"); // correo | codigo | listo
  const [email, setEmail] = useState(String(parametros.email ?? ""));
  const [codigo, setCodigo] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [espera, setEspera] = useState(0);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const volver = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/login");
  };

  const pedirCodigo = async () => {
    const invalido = validarEmail(email);
    if (invalido) {
      setErrores({ email: invalido });
      return false;
    }
    setErrores({});
    setEnviando(true);
    try {
      await requestPasswordReset(email.trim().toLowerCase());
      setEspera(ESPERA_REENVIO);
      return true;
    } catch (e) {
      setErrores({
        general:
          e?.status === 429
            ? "Hiciste muchas solicitudes. Espera unos minutos e inténtalo de nuevo."
            : e?.message || "No se pudo enviar el código. Inténtalo de nuevo.",
      });
      return false;
    } finally {
      setEnviando(false);
    }
  };

  const continuar = async () => {
    if (await pedirCodigo()) setPaso("codigo");
  };

  const guardar = async () => {
    const nuevos = {};
    if (!/^\d{6}$/.test(codigo)) nuevos.codigo = "Escribe los 6 números del código.";
    const errorClave = validarPasswordNueva(nueva);
    if (errorClave) nuevos.nueva = errorClave;
    else if (nueva !== confirmar) nuevos.confirmar = "Las contraseñas no coinciden.";
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setEnviando(true);
    try {
      await resetPassword({ email: email.trim().toLowerCase(), codigo, nueva });
      setPaso("listo");
    } catch (e) {
      setErrores({
        codigo:
          e?.status === 429
            ? "Hiciste muchos intentos. Espera unos minutos."
            : e?.message || "No se pudo cambiar la contraseña.",
      });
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
          {paso === "listo" ? (
            <View style={s.listo}>
              <View style={s.listoIcono}>
                <MaterialIcons name="check" size={28} color={status.activa.text} />
              </View>
              <Text style={s.title}>Contraseña actualizada</Text>
              <Text style={s.subtitle}>Ya puedes iniciar sesión con tu contraseña nueva.</Text>
              <AppButton title="Iniciar sesión" onAction={() => router.replace("/(auth)/login")} />
            </View>
          ) : paso === "codigo" ? (
            <>
              <View>
                <Text style={s.title}>Revisa tu correo</Text>
                <Text style={s.subtitle}>
                  Si {email.trim()} tiene una cuenta, te enviamos un código de 6 dígitos. Vence en 15
                  minutos; si no lo ves, revisa la carpeta de spam.
                </Text>
              </View>

              <View style={s.campo}>
                <Text style={s.etiqueta}>CÓDIGO</Text>
                <TextInput
                  value={codigo}
                  onChangeText={(t) => {
                    setCodigo(t.replace(/\D/g, "").slice(0, 6));
                    if (errores.codigo) setErrores((e) => ({ ...e, codigo: null }));
                  }}
                  placeholder="000000"
                  placeholderTextColor={colors.slate300}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                  style={[s.codigo, errores.codigo && s.codigoError]}
                />
                {!!errores.codigo && <Text style={s.errorCampo}>{errores.codigo}</Text>}
              </View>

              <AppTextInput
                label="CONTRASEÑA NUEVA"
                leftIcon="lock-outline"
                rightIcon="visibility"
                value={nueva}
                onChangeText={setNueva}
                placeholder="Mínimo 8, con mayúscula y número"
                error={errores.nueva}
                autoCapitalize="none"
              />
              <AppTextInput
                label="CONFIRMAR CONTRASEÑA"
                leftIcon="lock-outline"
                rightIcon="visibility"
                value={confirmar}
                onChangeText={setConfirmar}
                placeholder="Repite la contraseña"
                error={errores.confirmar}
                autoCapitalize="none"
              />

              <AppButton title="Guardar contraseña" isLoading={enviando} onAction={guardar} />

              <View style={s.enlaces}>
                <TouchableOpacity
                  onPress={() => {
                    setPaso("correo");
                    setCodigo("");
                    setErrores({});
                  }}
                  hitSlop={8}
                  disabled={enviando}
                >
                  <Text style={s.enlace}>Cambiar correo</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={pedirCodigo} hitSlop={8} disabled={enviando || espera > 0}>
                  <Text style={[s.enlace, espera > 0 && s.enlaceOff]}>
                    {espera > 0 ? `Reenviar en ${espera} s` : "Reenviar código"}
                  </Text>
                </TouchableOpacity>
              </View>
              {!!errores.general && <Text style={s.errorCampo}>{errores.general}</Text>}
            </>
          ) : (
            <>
              <View>
                <Text style={s.title}>¿Olvidaste tu contraseña?</Text>
                <Text style={s.subtitle}>
                  Escribe el correo de tu cuenta y te enviaremos un código de 6 dígitos para crear una nueva.
                </Text>
              </View>

              <AppTextInput
                label="CORREO ELECTRÓNICO"
                placeholder="nombre@empresa.com"
                leftIcon="mail-outline"
                value={email}
                error={errores.email}
                onChangeText={(texto) => {
                  setEmail(texto);
                  if (errores.email || errores.general) setErrores({});
                }}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              {!!errores.general && (
                <View style={s.errorBox}>
                  <Text style={s.errorText}>{errores.general}</Text>
                </View>
              )}

              <AppButton title="Enviar código" isLoading={enviando} onAction={continuar} />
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
  campo: { gap: spacing[2] },
  etiqueta: { fontSize: fontSize.xs, fontWeight: fontWeight.bold, color: colors.foreground, letterSpacing: 0.4 },
  codigo: {
    height: 56,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.lg,
    textAlign: "center",
    fontSize: 28,
    fontWeight: fontWeight.bold,
    letterSpacing: 10,
    color: colors.foreground,
    fontFamily: fontFamily.mono,
  },
  codigoError: { borderColor: status.cancelada.border },
  errorCampo: { fontSize: fontSize.xs, color: status.cancelada.text },
  enlaces: { flexDirection: "row", justifyContent: "space-between" },
  enlace: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.sky600 },
  enlaceOff: { color: colors.mutedForeground },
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
