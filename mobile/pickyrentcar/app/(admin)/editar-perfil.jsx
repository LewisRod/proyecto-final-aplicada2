import { useEffect, useState } from "react";
import {
  Alert,
  Image,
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
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { SaveFormat, manipulateAsync } from "expo-image-manipulator";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { theme } from "../../constants/Theme";
import useAuth from "../../context/AuthContext";
import AppButton from "../../components/ui/AppButton";
import {
  deleteAvatar,
  getBusinessDetails,
  updateAccount,
  updateCompanyName,
  uploadAvatar,
} from "../../services/api";
import { soloDigitosTelefono, validarTelefono } from "../../utils/validation.js";

const { colors, fontSize, fontWeight, radius, spacing } = theme;

const iniciales = (texto) =>
  (texto || "A").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export default function EditarPerfilAdmin() {
  const { user, updateUser } = useAuth();
  const queryClient = useQueryClient();
  const [nombre, setNombre] = useState(user?.nombre ?? "");
  const [telefono, setTelefono] = useState(soloDigitosTelefono(user?.telefono));
  // foto: undefined = sin cambios, null = quitarla, objeto = nueva del teléfono.
  const [foto, setFoto] = useState(undefined);
  const [guardando, setGuardando] = useState(false);

  // Solo el admin (dueño de flota) tiene empresa: sale en el catálogo.
  const esDueno = user?.rol === "admin";
  const negocio = useQuery({
    queryKey: ["admin", "negocio"],
    queryFn: getBusinessDetails,
    enabled: esDueno,
  });
  const empresaGuardada = negocio.data?.nombreEmpresa ?? "";
  const [empresa, setEmpresa] = useState("");
  useEffect(() => {
    setEmpresa(empresaGuardada);
  }, [empresaGuardada]);
  const empresaCambio = esDueno && empresa.trim() !== empresaGuardada;

  const fotoActual = user?.avatarUrl ?? null;
  const vista = foto === undefined ? fotoActual : foto?.uri ?? null;
  const hayCambios =
    nombre.trim() !== (user?.nombre ?? "") ||
    telefono !== soloDigitosTelefono(user?.telefono) ||
    foto !== undefined ||
    empresaCambio;

  const elegirFoto = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert("Permiso necesario", "Permite el acceso a tus fotos para cambiar la foto de perfil.");
      return;
    }
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    if (resultado.canceled || !resultado.assets?.[0]) return;
    // El API acepta fotos de hasta 2 MB y una foto del teléfono suele pasarse
    // (el servidor corta la subida y la app solo ve "no se pudo conectar").
    // Para un avatar basta 512 px en JPEG: queda en unos 50-150 KB.
    try {
      const reducida = await manipulateAsync(
        resultado.assets[0].uri,
        [{ resize: { width: 512, height: 512 } }],
        { compress: 0.8, format: SaveFormat.JPEG },
      );
      setFoto({ uri: reducida.uri, mimeType: "image/jpeg", fileName: "avatar.jpg" });
    } catch {
      Alert.alert("No se pudo usar la foto", "Prueba con otra imagen.");
    }
  };

  const opcionesFoto = () => {
    const botones = [{ text: "Elegir de la galería", onPress: elegirFoto }];
    if (vista) botones.push({ text: "Quitar foto", style: "destructive", onPress: () => setFoto(null) });
    botones.push({ text: "Cancelar", style: "cancel" });
    Alert.alert("Foto de perfil", undefined, botones);
  };

  const guardar = async () => {
    if (nombre.trim().length < 2) {
      Alert.alert("Revisa el nombre", "El nombre debe tener al menos 2 caracteres.");
      return;
    }
    const errorTelefono = validarTelefono(telefono);
    if (errorTelefono) {
      Alert.alert("Revisa el teléfono", errorTelefono);
      return;
    }
    if (empresaCambio && empresa.trim() && empresa.trim().length < 2) {
      Alert.alert("Revisa la empresa", "El nombre de la empresa debe tener al menos 2 caracteres.");
      return;
    }
    setGuardando(true);
    try {
      if (empresaCambio) {
        await updateCompanyName(empresa.trim() || null);
        queryClient.invalidateQueries({ queryKey: ["admin", "negocio"] });
        queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      }
      const cambios = { nombre: nombre.trim(), telefono: telefono.trim() || null };
      // La foto se sube solo al guardar, así no quedan fotos sin usar.
      if (foto) cambios.avatarUrl = (await uploadAvatar(foto)).url;
      else if (foto === null) cambios.avatarUrl = null;

      const { usuario } = await updateAccount(cambios);
      await updateUser({ nombre: usuario.nombre, telefono: usuario.telefono, avatarUrl: usuario.avatarUrl });
      queryClient.invalidateQueries({ queryKey: ["admin", "cuenta"] });

      // La foto anterior ya no se usa: se borra (si falla, no importa).
      if (foto !== undefined && fotoActual && fotoActual !== usuario.avatarUrl) {
        deleteAvatar(fotoActual).catch(() => {});
      }
      router.back();
    } catch (error) {
      Alert.alert("No se pudo guardar", error?.message || "Inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={s.screen} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7} disabled={guardando}>
            <Text style={s.cancelar}>Cancelar</Text>
          </TouchableOpacity>
          <Text style={s.titulo}>Editar perfil</Text>
          <View style={{ width: 64 }} />
        </View>

        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={s.fotoZona} onPress={opcionesFoto} activeOpacity={0.85} disabled={guardando}>
            <View style={s.avatar}>
              {vista ? (
                <Image source={{ uri: vista }} style={s.avatarImg} />
              ) : (
                <Text style={s.avatarText}>{iniciales(nombre || user?.email)}</Text>
              )}
              <View style={s.camara}>
                <MaterialIcons name="photo-camera" size={16} color={colors.white} />
              </View>
            </View>
            <Text style={s.cambiarFoto}>Cambiar foto</Text>
          </TouchableOpacity>

          <View style={s.campo}>
            <Text style={s.etiqueta}>Nombre completo</Text>
            <TextInput
              value={nombre}
              onChangeText={setNombre}
              placeholder="Tu nombre"
              placeholderTextColor={colors.mutedForeground}
              maxLength={100}
              style={s.input}
              editable={!guardando}
            />
          </View>

          <View style={s.campo}>
            <Text style={s.etiqueta}>Teléfono</Text>
            <TextInput
              value={telefono}
              onChangeText={(t) => setTelefono(soloDigitosTelefono(t))}
              placeholder="8095550101"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              maxLength={10}
              style={s.input}
              editable={!guardando}
            />
            <Text style={s.ayuda}>Déjalo vacío para quitarlo.</Text>
          </View>

          {esDueno && (
            <View style={s.campo}>
              <Text style={s.etiqueta}>Nombre de la empresa</Text>
              <TextInput
                value={empresa}
                onChangeText={setEmpresa}
                placeholder="Ej. Rent a Car Macorís"
                placeholderTextColor={colors.mutedForeground}
                maxLength={100}
                style={s.input}
                editable={!guardando && !negocio.isLoading}
              />
              <Text style={s.ayuda}>Aparece en el catálogo junto a tus vehículos. Déjalo vacío para no mostrarlo.</Text>
            </View>
          )}

          <View style={s.campo}>
            <Text style={s.etiqueta}>Correo</Text>
            <Text style={s.soloLectura}>{user?.email}</Text>
          </View>

          <AppButton title="Guardar cambios" onAction={guardar} isLoading={guardando} disabled={!hayCambios} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cancelar: { width: 64, fontSize: fontSize.sm, color: colors.mutedForeground },
  titulo: { fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.foreground },
  contenido: { padding: spacing[5], gap: spacing[5] },
  fotoZona: { alignItems: "center", gap: spacing[2] },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImg: { width: 104, height: 104, borderRadius: 52 },
  avatarText: { color: colors.white, fontSize: fontSize["3xl"], fontWeight: fontWeight.bold },
  camara: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.sidebarPrimary,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  cambiarFoto: { fontSize: fontSize.sm, color: colors.sidebarPrimary, fontWeight: fontWeight.semibold },
  campo: { gap: spacing[1] + 2 },
  etiqueta: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.foreground },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[3],
    fontSize: fontSize.base,
    color: colors.foreground,
  },
  ayuda: { fontSize: fontSize.xs, color: colors.mutedForeground },
  soloLectura: { fontSize: fontSize.base, color: colors.mutedForeground, paddingVertical: spacing[2] },
});
