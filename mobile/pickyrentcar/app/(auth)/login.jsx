import { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, useRouter } from "expo-router";
import useAuth from "../../context/AuthContext";
import AppTextInput from "../../components/ui/AppTextInput.jsx";
import AppButton from "../../components/ui/AppButton.jsx";
import { theme } from "../../constants/Theme.js";
import {
  juntarErrores,
  validarEmail,
  validarPasswordLogin,
} from "../../utils/validation.js";

const {
  colors,
  status,
  fontFamily,
  fontSize,
  fontWeight,
  letterSpacing,
  radius,
  shadows,
  spacing,
} = theme;

export default function Login() {
  const router = useRouter();
  const {
    handleLogin,
    handleGoogle,
    isLoading,
    isGoogleLoading,
    isBlocked,
    error,
    setError,
    sessionNotice,
  } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState(null);
  const [formError, setFormError] = useState(null);

  const displayError = formError || error;

  useEffect(() => {
    setError(null);
  }, []);

  const cambiar = (campo) => (text) => {
    setForm((prev) => ({ ...prev, [campo]: text }));
    setFieldErrors((prev) => (prev ? { ...prev, [campo]: null } : prev));
  };

  const iniciarSesion = () => {
    const errores = juntarErrores({
      email: validarEmail(form.email),
      password: validarPasswordLogin(form.password),
    });
    setFieldErrors(errores);
    if (!errores) handleLogin(form);
  };

  return (
    <SafeAreaView style={s.container}>
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.header}>
          <View style={s.brand}>
            <Image
              source={require("../../assets/images/PickyRentCa-ico.png")}
              style={s.logo}
              resizeMode="contain"
            />

            <Text style={s.brandName}>PickyRentCar</Text>
          </View>

          <Text style={s.description}>
            Inicia sesión para gestionar tu cuenta y tus reservas.
          </Text>
        </View>

        <View style={s.card}>
          <View style={s.cardHeader}>
            <Text style={s.title}>Iniciar sesión</Text>
            <Text style={s.subtitle}>
              Introduce tus credenciales para continuar.
            </Text>
          </View>

          <View style={s.form}>
            <AppTextInput
              label="CORREO ELECTRÓNICO"
              placeholder="nombre@empresa.com"
              leftIcon="mail-outline"
              value={form.email}
              error={fieldErrors?.email}
              onChangeText={cambiar("email")}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <AppTextInput
              label="CONTRASEÑA"
              placeholder="********"
              leftIcon="lock-outline"
              rightIcon="visibility"
              value={form.password}
              error={fieldErrors?.password}
              onChangeText={cambiar("password")}
            />

            <Link
              href={{ pathname: "/(auth)/recuperar", params: { email: form.email } }}
              asChild
            >
              <Text style={s.forgotLink}>¿Olvidaste tu contraseña?</Text>
            </Link>
          </View>

          {sessionNotice && !displayError && (
            <View style={s.errorBox}>
              <Text style={s.errorText}>{sessionNotice}</Text>
            </View>
          )}

          {displayError && (
            <View style={s.errorBox}>
              <Text style={s.errorText}>{displayError}</Text>
            </View>
          )}

          <AppButton
            title="Iniciar sesión"
            isLoading={isLoading}
            disabled={isBlocked}
            onAction={iniciarSesion}
          />

          <View style={s.divider}>
            <View style={s.line} />
            <Text style={s.dividerText}>o</Text>
            <View style={s.line} />
          </View>

          <AppButton
            title="Iniciar sesión con Google"
            onAction={handleGoogle}
            isDark={false}
            icon="google"
            isLoading={isGoogleLoading}
            disabled={isBlocked}
          />

          <View style={s.footer}>
            <View style={s.registerContainer}>
              <Text style={s.registerText}>¿No tienes una cuenta? </Text>

              <Link href="/(auth)/signup" asChild>
                <Text style={s.registerLink}>Crear cuenta</Text>
              </Link>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.mutedBg30,
  },

  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[8],
  },

  header: {
    alignItems: "center",
    marginBottom: spacing[6],
  },

  brand: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    marginBottom: spacing[4],
  },

  logo: {
    width: 65,
    height: 65,
  },

  brandName: {
    fontFamily: fontFamily.heading,
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    letterSpacing: letterSpacing.tight,
    color: colors.foreground,
  },

  description: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
    textAlign: "center",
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

  cardHeader: {
    marginBottom: 2,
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
    color: colors.mutedForeground,
  },

  form: {
    gap: spacing[4],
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

  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },

  line: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },

  dividerText: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.xs,
    color: colors.mutedForeground,
  },

  footer: {
    alignItems: "center",
    gap: spacing[2],
    marginTop: 2,
  },

  registerContainer: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "center",
  },

  registerText: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
  },

  forgotLink: {
    alignSelf: "flex-end",
    marginTop: -spacing[2],
    paddingVertical: spacing[1],
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.sky600,
  },

  registerLink: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.sky600,
  },
});
