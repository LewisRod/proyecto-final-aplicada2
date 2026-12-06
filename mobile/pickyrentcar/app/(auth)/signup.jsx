import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Link, useRouter } from "expo-router";
import useAuth from "../../context/AuthContext";
import AppTextInput from "../../components/ui/AppTextInput.jsx";
import AppButton from "../../components/ui/AppButton.jsx";
import { theme } from "../../constants/Theme.js";
import {
  juntarErrores,
  validarEmail,
  validarNombre,
  validarPasswordNueva,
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

export default function Signup() {
  const router = useRouter();
  const { handleSignup, isLoading, isBlocked, error, setError } = useAuth();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [form, setForm] = useState({ nombre: "", email: "", password: "" });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState(null);

  useEffect(()=>{
    setError(null);
  },[]);

  const cambiar = (campo) => (text) => {
    setForm((prev) => ({ ...prev, [campo]: text }));
    setFieldErrors((prev) => (prev ? { ...prev, [campo]: null } : prev));
  };

  const crearCuenta = () => {
    const errores = juntarErrores({
      nombre: validarNombre(form.nombre),
      email: validarEmail(form.email),
      password: validarPasswordNueva(form.password),
    });
    setFieldErrors(errores);
    if (!errores) handleSignup(form);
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
            Regístrate como cliente y reserva el vehículo que necesites de forma
            rápida y segura.
          </Text>
        </View>

        <View style={s.card}>
          <View style={s.cardHeader}>
            <Text style={s.title}>Registro de Cliente</Text>
          </View>

          <View style={s.form}>
            <AppTextInput
              label="NOMBRE COMPLETO"
              placeholder="Ej. Juan Pérez"
              leftIcon="person-outline"
              value={form.nombre}
              error={fieldErrors?.nombre}
              onChangeText={cambiar("nombre")}
            />

            <AppTextInput
              label="CORREO ELECTRÓNICO"
              placeholder="nombre@correo.com"
              leftIcon="mail-outline"
              keyboardType="email-address"
              autoCapitalize="none"
              value={form.email}
              error={fieldErrors?.email}
              onChangeText={cambiar("email")}
            />

            <AppTextInput
              label="CONTRASEÑA"
              placeholder="••••••••"
              leftIcon="lock-open"
              rightIcon="visibility"
              value={form.password}
              error={fieldErrors?.password}
              onChangeText={cambiar("password")}
            />
          </View>

          {error ? (
            <View style={s.errorBox}>
              <Text style={s.errorText}>{error}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={s.termsContainer}
            activeOpacity={0.7}
            onPress={() => setAcceptedTerms(!acceptedTerms)}
          >
            <View style={[s.checkbox, acceptedTerms && s.checkboxChecked]}>
              {acceptedTerms && (
                <MaterialIcons
                  name="check"
                  size={14}
                  color={colors.primaryForeground}
                />
              )}
            </View>

            <Text style={s.termsText}>
              Acepto los <Text style={s.termsLink}>Términos de Servicio</Text> y
              la <Text style={s.termsLink}>Política de Privacidad</Text>.
            </Text>
          </TouchableOpacity>

          <AppButton
            title="Crear cuenta"
            isLoading={isLoading}
            disabled={isBlocked}
            onAction={crearCuenta}
          />

          <View style={s.divider}>
            <View style={s.line} />
            <Text style={s.dividerText}>o</Text>
            <View style={s.line} />
          </View>

          <AppButton
            title="Registrarse con Google"
            onAction={() => null}
            isDark={false}
            icon="google"
            iconColor={colors.googleBlue}
            isLoading={isGoogleLoading}
          />

          <View style={s.footer}>
            <View style={s.loginContainer}>
              <Text style={s.loginText}>¿Ya tienes una cuenta? </Text>

              <Link href="/(auth)/login" asChild>
                <Text style={s.loginLink}>Inicia sesión</Text>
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
    backgroundColor: colors.white,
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
    width: 60,
    height: 60,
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
    maxWidth: 300,
  },

  card: {
    backgroundColor: colors.card,
    borderRadius: radius.cardLarge,
    borderWidth: 1.5,
    borderColor: colors.accent,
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
    fontWeight: fontWeight.bold,
    color: colors.cardForeground,
    marginBottom: 4,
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

  termsContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing[2],
  },

  checkbox: {
    width: 18,
    height: 18,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },

  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  termsText: {
    flex: 1,
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
  },

  termsLink: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.sky600,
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
    marginTop: 2,
  },

  loginContainer: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "center",
  },

  loginText: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
  },

  loginLink: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.sky600,
  },
});