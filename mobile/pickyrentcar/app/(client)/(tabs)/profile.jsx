import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import useAuth from "../../../context/AuthContext";
import { getProfile } from "../../../services/api";
import { theme } from "../../../constants/Theme";

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return "US";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("es-ES", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function Profile() {
  const router = useRouter();
  const { user, logout, refreshSession } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [logoutConfirmVisible, setLogoutConfirmVisible] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const data = await getProfile();
      setProfile(data?.usuario || data || null);
      setLoadError(null);
    } catch (err) {
      setLoadError(err?.message || "No se pudo cargar tu perfil.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      // Primero la sesión: si ya es admin, la app cambia de panel.
      refreshSession();
      loadData();
    }, [loadData, refreshSession])
  );

  const bookingsCount = profile?.totalReservas ?? 0;
  const favoritesCount = profile?.totalFavoritos ?? 0;

  if (loading && !profile) {
    return (
      <SafeAreaView style={s.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={s.loadingContainer}>
        <Text style={s.errorText}>{loadError || "No se pudo cargar tu perfil."}</Text>
        <TouchableOpacity
          style={s.retryBtn}
          onPress={() => {
            setLoading(true);
            loadData();
          }}
          activeOpacity={0.85}
        >
          <Text style={s.retryBtnText}>Reintentar</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const displayName = profile?.nombre || user?.nombre || "Usuario";
  const displayEmail = profile?.email || user?.email || "";
  const displayPhone = profile?.telefono || "Sin teléfono registrado";
  const createdAtText = formatDate(profile?.createdAt);

  return (
    <SafeAreaView style={s.safeArea} edges={["top"]}>
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.headerRow}>
          <View style={s.headerTextWrap}>
            <Text style={s.title}>Mi perfil</Text>
            <Text style={s.subtitle}>
              Mantén actualizados tus datos personales y tu cuenta.
            </Text>
          </View>
          <TouchableOpacity
            style={s.editPillBtn}
            onPress={() => router.push("/(client)/profile/edit")}
            activeOpacity={0.8}
          >
            <Ionicons name="create-outline" size={14} color={theme.colors.primary} />
            <Text style={s.editPillText}>Editar perfil</Text>
          </TouchableOpacity>
        </View>
        <View style={s.card}>
          <View style={s.userTopRow}>
            <View style={s.avatarCircle}>
              {profile?.avatarUrl ? (
                <Image source={{ uri: profile.avatarUrl }} style={s.avatarImg} />
              ) : (
                <Text style={s.avatarInitials}>{getInitials(displayName)}</Text>
              )}
            </View>

            <View style={s.userInfo}>
              <Text style={s.userName} numberOfLines={1}>
                {displayName}
              </Text>
              {!!displayEmail && (
                <Text style={s.userEmail} numberOfLines={1}>
                  {displayEmail}
                </Text>
              )}
            </View>
          </View>
          <View style={s.metricsRow}>
            <View style={s.metricBox}>
              <Text style={s.metricValue}>{bookingsCount}</Text>
              <Text style={s.metricLabel}>Reservas</Text>
            </View>
            <View style={s.metricDivider} />
            <View style={s.metricBox}>
              <Text style={s.metricValue}>{favoritesCount}</Text>
              <Text style={s.metricLabel}>Favoritos</Text>
            </View>
          </View>
        </View>
        <View style={s.card}>
          <Text style={s.sectionTitle}>Información personal</Text>

          <InfoRow icon="person-outline" label="Nombre completo" value={displayName} />
          <InfoRow
            icon="mail-outline"
            label="Correo electrónico"
            value={displayEmail || "—"}
          />
          <InfoRow
            icon="call-outline"
            label="Teléfono móvil"
            value={displayPhone}
            isLast
          />
        </View>
        <View style={s.card}>
          <Text style={s.sectionTitle}>Cuenta</Text>

          <MenuRow
            icon="heart-outline"
            label={`Mis favoritos (${favoritesCount})`}
            onPress={() => router.push("/(client)/profile/favorites")}
          />
          <MenuRow
            icon="calendar-outline"
            label={`Mis reservas (${bookingsCount})`}
            onPress={() => router.push("/(client)/(tabs)/booking")}
          />

         <MenuRow
            icon="card-outline"
            label="Mis pagos"
            onPress={() => router.push("/(client)/payment")}
          />

          <MenuRow
            icon="lock-closed-outline"
            label="Contraseña"
            onPress={() => router.push("/cambiar-password")}
          />

          <MenuRow
            icon="briefcase-outline"
            label="Publicar mi flota"
            onPress={() => router.push("/(client)/profile/afiliarse")}
          />

          <InfoRow
            icon="time-outline"
            label="Miembro desde"
            value={createdAtText}
            isLast
          />
        </View>
        <TouchableOpacity
          style={s.logoutBtn}
          onPress={() => setLogoutConfirmVisible(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="log-out-outline" size={18} color="#DC2626" />
          <Text style={s.logoutText}>Cerrar sesión</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={logoutConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutConfirmVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Cerrar sesión</Text>
            <Text style={s.modalDesc}>
              ¿Seguro que deseas cerrar sesión en tu cuenta?
            </Text>
            <View style={s.modalActions}>
              <TouchableOpacity
                style={s.modalCancelBtn}
                onPress={() => setLogoutConfirmVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={s.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.modalConfirmBtn}
                onPress={() => {
                  setLogoutConfirmVisible(false);
                  logout();
                }}
                activeOpacity={0.85}
              >
                <Text style={s.modalConfirmText}>Cerrar sesión</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function InfoRow({ icon, label, value, isLast = false }) {
  return (
    <View style={[s.infoRow, !isLast && s.rowBorder]}>
      <View style={s.iconBox}>
        <Ionicons name={icon} size={18} color={theme.colors.mutedForeground} />
      </View>
      <View style={s.infoTextWrap}>
        <Text style={s.infoLabel}>{label}</Text>
        <Text style={s.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

function MenuRow({ icon, label, onPress, isLast = false }) {
  return (
    <TouchableOpacity
      style={[s.menuRow, !isLast && s.rowBorder]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={s.menuLeft}>
        <View style={s.iconBox}>
          <Ionicons name={icon} size={18} color={theme.colors.primary} />
        </View>
        <Text style={s.menuLabel}>{label}</Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={theme.colors.mutedForeground}
      />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F1F5F9" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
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
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 4,
  },
  headerTextWrap: { flex: 1 },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: theme.colors.primary,
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 13,
    color: theme.colors.mutedForeground,
    marginTop: 4,
    lineHeight: 18,
  },
  editPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 9999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  editPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: theme.colors.primary,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 16,
  },
  userTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingBottom: 16,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.primary,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  avatarImg: { width: 64, height: 64, borderRadius: 32 },
  avatarInitials: { fontSize: 22, fontWeight: "700", color: "#FFFFFF" },
  userInfo: { flex: 1, gap: 3 },
  userName: { fontSize: 18, fontWeight: "700", color: theme.colors.primary },
  userEmail: { fontSize: 13, color: theme.colors.mutedForeground },
  metricsRow: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 14,
  },
  metricBox: { flex: 1, alignItems: "center", gap: 2 },
  metricDivider: { width: 1, height: 28, backgroundColor: "#F1F5F9" },
  metricValue: { fontSize: 15, fontWeight: "700", color: theme.colors.primary },
  metricLabel: { fontSize: 11, color: theme.colors.mutedForeground },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: theme.colors.primary,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
  },
  menuLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
  },
  infoTextWrap: { flex: 1, gap: 2 },
  infoLabel: { fontSize: 11, color: theme.colors.mutedForeground },
  infoValue: { fontSize: 14, fontWeight: "500", color: theme.colors.primary },
  menuLabel: { fontSize: 14, fontWeight: "500", color: theme.colors.primary },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 9999,
    paddingVertical: 14,
    marginTop: 4,
  },
  logoutText: { fontSize: 14, fontWeight: "600", color: "#DC2626" },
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
    backgroundColor: "#DC2626",
  },
  modalConfirmText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
