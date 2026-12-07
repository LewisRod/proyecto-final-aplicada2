import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import useAuth from "../../../context/AuthContext";
import AppButton from "../../../components/ui/AppButton";
import AppTextInput from "../../../components/ui/AppTextInput";
import { theme } from "../../../constants/Theme";
import { createAdminRequest, getMyAdminRequest } from "../../../services/api";
import { soloDigitosTelefono, validarTelefono } from "../../../utils/validation.js";

const { colors, status, spacing, fontSize, fontWeight, radius } = theme;

const MAX_MENSAJE = 1000;

/** El cliente pide ser administrador para publicar su flota. */
export default function Afiliarse() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: solicitud, isLoading, error: errorCarga, refetch } = useQuery({
    queryKey: ["mi-solicitud-admin"],
    queryFn: getMyAdminRequest,
    retry: 0,
  });

  const [negocio, setNegocio] = useState("");
  const [telefono, setTelefono] = useState(soloDigitosTelefono(user?.telefono));
  const [mensaje, setMensaje] = useState("");
  const [errores, setErrores] = useState({});
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const volver = () => (router.canGoBack() ? router.back() : router.navigate("/(client)/(tabs)/profile"));

  const enviar = async () => {
    const nuevos = {};
    if (negocio.trim().length < 2) nuevos.negocio = "Escribe el nombre de tu negocio.";
    const errorTelefono = validarTelefono(telefono);
    if (errorTelefono) nuevos.telefono = errorTelefono;
    setErrores(nuevos);
    setError("");
    if (Object.keys(nuevos).length) return;

    setEnviando(true);
    try {
      await createAdminRequest({
        nombreNegocio: negocio.trim(),
        telefono: telefono || undefined,
        mensaje: mensaje.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["mi-solicitud-admin"] });
    } catch (e) {
      setError(e?.message || "No se pudo enviar la solicitud. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  const pendiente = solicitud?.estado === "pendiente";
  const rechazada = solicitud?.estado === "rechazada";

  return (
    <SafeAreaView style={s.pantalla} edges={["top", "bottom"]}>
      <View style={s.cabecera}>
        <TouchableOpacity onPress={volver} hitSlop={8} style={s.atras}>
          <MaterialIcons name="arrow-back" size={22} color={colors.slate900} />
        </TouchableOpacity>
        <Text style={s.cabeceraTitulo}>Publicar mi flota</Text>
        <View style={s.atras} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
          {isLoading ? (
            <ActivityIndicator style={{ marginTop: spacing[10] }} color={colors.primary} />
          ) : errorCarga ? (
            <View style={s.centro}>
              <Text style={s.texto}>No pudimos cargar tu solicitud.</Text>
              <AppButton title="Reintentar" onAction={() => refetch()} isDark={false} />
            </View>
          ) : pendiente ? (
            <View style={[s.aviso, { backgroundColor: status.pendiente.bg, borderColor: status.pendiente.border }]}>
              <MaterialIcons name="hourglass-top" size={22} color={status.pendiente.text} />
              <View style={s.avisoCuerpo}>
                <Text style={[s.avisoTitulo, { color: status.pendiente.text }]}>Solicitud en revisión</Text>
                <Text style={[s.avisoTexto, { color: status.pendiente.text }]}>
                  Recibimos la solicitud de {solicitud.nombreNegocio}. Cuando la aprueben, verás el panel de
                  administrador al volver a abrir tu perfil o la app.
                </Text>
              </View>
            </View>
          ) : (
            <>
              <View style={s.intro}>
                <Text style={s.titulo}>¿Tienes vehículos para rentar?</Text>
                <Text style={s.texto}>
                  Afíliate como administrador para publicar tu flota y recibir reservas. El equipo de
                  PickyRentCar revisa cada solicitud.
                </Text>
              </View>

              {rechazada && (
                <View style={[s.aviso, { backgroundColor: status.cancelada.bg, borderColor: status.cancelada.border }]}>
                  <MaterialIcons name="error-outline" size={22} color={status.cancelada.text} />
                  <View style={s.avisoCuerpo}>
                    <Text style={[s.avisoTitulo, { color: status.cancelada.text }]}>
                      Tu solicitud anterior fue rechazada
                    </Text>
                    {!!solicitud.motivoRechazo && (
                      <Text style={[s.avisoTexto, { color: status.cancelada.text }]}>
                        Motivo: {solicitud.motivoRechazo}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              <View style={s.formulario}>
                <AppTextInput
                  label="Nombre del negocio"
                  leftIcon="storefront"
                  value={negocio}
                  onChangeText={(t) => setNegocio(t.slice(0, 100))}
                  placeholder="Rent a Car Macorís"
                  error={errores.negocio}
                />

                <AppTextInput
                  label="Teléfono de contacto (opcional)"
                  leftIcon="call"
                  value={telefono}
                  onChangeText={(t) => setTelefono(soloDigitosTelefono(t))}
                  placeholder="8095550101"
                  keyboardType="number-pad"
                  error={errores.telefono}
                />

                <View style={s.campo}>
                  <Text style={s.etiqueta}>Cuéntanos de tu flota (opcional)</Text>
                  <TextInput
                    value={mensaje}
                    onChangeText={(t) => setMensaje(t.slice(0, MAX_MENSAJE))}
                    placeholder="Cuántos vehículos tienes, de qué tipo, dónde operas…"
                    placeholderTextColor={colors.mutedForeground}
                    multiline
                    textAlignVertical="top"
                    style={s.area}
                  />
                  <Text style={s.contador}>
                    {mensaje.length}/{MAX_MENSAJE}
                  </Text>
                </View>
              </View>

              {!!error && (
                <View style={[s.aviso, { backgroundColor: status.cancelada.bg, borderColor: status.cancelada.border }]}>
                  <Text style={[s.avisoTexto, { color: status.cancelada.text }]}>{error}</Text>
                </View>
              )}

              <AppButton
                title={rechazada ? "Enviar de nuevo" : "Enviar solicitud"}
                onAction={enviar}
                isLoading={enviando}
              />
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
  intro: { gap: spacing[2] },
  titulo: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.slate900 },
  texto: { fontSize: fontSize.sm, lineHeight: 20, color: colors.mutedForeground },
  aviso: {
    flexDirection: "row",
    gap: spacing[3],
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  avisoCuerpo: { flex: 1, gap: 4 },
  avisoTitulo: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  avisoTexto: { fontSize: fontSize.sm, lineHeight: 20 },
  formulario: {
    gap: spacing[4],
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  campo: { gap: spacing[2] },
  etiqueta: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.foreground },
  area: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.lg,
    padding: spacing[3],
    fontSize: fontSize.sm,
    color: colors.foreground,
  },
  contador: { alignSelf: "flex-end", fontSize: fontSize.xs, color: colors.mutedForeground },
});
