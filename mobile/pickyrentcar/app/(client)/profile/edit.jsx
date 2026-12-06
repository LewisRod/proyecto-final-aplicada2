import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getProfile, updateProfile } from "../../../services/api";
import useAuth from "../../../context/AuthContext";
import { theme } from "../../../constants/Theme";

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return "US";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function EditProfile() {
  const router = useRouter();
  const { updateUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);

  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(null);
  // Valores guardados en el servidor, para saber si hay cambios sin guardar.
  const [original, setOriginal] = useState({ nombre: "", telefono: "" });

  // Subir reloadKey vuelve a cargar el perfil (botón "Reintentar").
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getProfile();
        const u = data?.usuario || data;
        if (!u) throw new Error("No se pudo cargar tu perfil.");
        if (!mounted) return;
        setNombre(u.nombre || "");
        setEmail(u.email || "");
        setTelefono(u.telefono || "");
        setAvatarUrl(u.avatarUrl || null);
        setOriginal({ nombre: u.nombre || "", telefono: u.telefono || "" });
      } catch (err) {
        if (mounted) setLoadError(err?.message || "No se pudo cargar tu perfil.");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [reloadKey]);

  const retryLoad = () => {
    setLoading(true);
    setLoadError(null);
    setReloadKey((k) => k + 1);
  };

  const hasChanges =
    nombre.trim() !== original.nombre || telefono.trim() !== original.telefono;

  const handleSave = () => {
    if (!nombre.trim()) {
      Alert.alert("Campo requerido", "El nombre completo es obligatorio.");
      return;
    }
    setConfirmVisible(true);
  };

  const confirmSave = async () => {
    setConfirmVisible(false);
    setSaving(true);
    try {
      const data = await updateProfile({
        nombre: nombre.trim(),
        // Vacío borra el teléfono.
        telefono: telefono.trim() || null,
      });
      // Que el resto de la app (p. ej. el saludo de las pestañas) vea el nombre nuevo.
      await updateUser({ nombre: data?.usuario?.nombre ?? nombre.trim() });
      router.back();
    } catch (err) {
      Alert.alert("Error", err?.message || "No se pudieron guardar los cambios.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={s.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={s.loadingContainer}>
        <Text style={s.errorText}>{loadError}</Text>
        <TouchableOpacity style={s.retryBtn} onPress={retryLoad} activeOpacity={0.85}>
          <Text style={s.retryBtnText}>Reintentar</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7}>
          <Text style={s.cancelText}>Volver</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safeArea} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7}>
            <Text style={s.cancelText}>Cancelar</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>Editar perfil</Text>
          <View style={s.headerSpacer} />
        </View>

        <ScrollView
          style={s.flex}
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.avatarSection}>
            <View style={s.avatarCircle}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={s.avatarImg} />
              ) : (
                <Text style={s.avatarInitials}>{getInitials(nombre)}</Text>
              )}
            </View>
          </View>

          <Field
            label="NOMBRE COMPLETO"
            value={nombre}
            onChangeText={setNombre}
            placeholder="Alejandro Vargas"
          />
          <Field
            label="CORREO ELECTRÓNICO"
            value={email}
            editable={false}
            style={s.inputDisabled}
          />
          <Field
            label="TELÉFONO MÓVIL"
            value={telefono}
            onChangeText={setTelefono}
            placeholder="+1 (809) 555-0192"
            keyboardType="phone-pad"
          />
        </ScrollView>

        <View style={s.footer}>
          <TouchableOpacity
            style={[s.saveBtn, (saving || !hasChanges) && s.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving || !hasChanges}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={s.saveBtnText}>Guardar cambios</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={confirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Guardar cambios</Text>
            <Text style={s.modalDesc}>
              ¿Deseas guardar los cambios realizados en tu perfil?
            </Text>
            <View style={s.modalActions}>
              <TouchableOpacity
                style={s.modalCancelBtn}
                onPress={() => setConfirmVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={s.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.modalConfirmBtn}
                onPress={confirmSave}
                activeOpacity={0.85}
              >
                <Text style={s.modalConfirmText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Field({ label, style, ...inputProps }) {
  return (
    <View style={s.fieldWrap}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput
        style={[s.input, style]}
        placeholderTextColor="#94A3B8"
        {...inputProps}
      />
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: "#FFFFFF" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 24,
    gap: 14,
  },
  errorText: {
    fontSize: 14,
    color: theme.colors.mutedForeground,
    textAlign: "center",
    lineHeight: 20,
  },
  retryBtn: {
    backgroundColor: theme.colors.primary,
    borderRadius: 9999,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  retryBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "500",
    color: theme.colors.mutedForeground,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  headerSpacer: { width: 60 },
  content: { padding: 20, gap: 16 },
  avatarSection: { alignItems: "center", marginBottom: 8, gap: 10 },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: theme.colors.primary,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  avatarImg: { width: 96, height: 96, borderRadius: 48 },
  avatarInitials: { fontSize: 32, fontWeight: "700", color: "#FFFFFF" },
  fieldWrap: { gap: 6 },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.mutedForeground,
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: theme.colors.primary,
  },
  inputDisabled: {
    opacity: 0.65,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    backgroundColor: "#FFFFFF",
  },
  saveBtn: {
    backgroundColor: theme.colors.primary,
    borderRadius: 9999,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    gap: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  modalDesc: {
    fontSize: 14,
    color: theme.colors.mutedForeground,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 8,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 9999,
    backgroundColor: "#F1F5F9",
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.primary,
  },
  modalConfirmBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 9999,
    backgroundColor: theme.colors.primary,
  },
  modalConfirmText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
