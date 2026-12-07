import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getVehicles, removeFavorite } from "../../../services/api";
import { theme } from "../../../constants/Theme";

const formatMoney = (valor) =>
  `RD$${Number(valor || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function Favorites() {
  const router = useRouter();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");

  const loadFavorites = useCallback(async () => {
    try {
      const data = await getVehicles({ favoritos: true });
      const list = data?.vehiculos || data || [];
      setVehicles(Array.isArray(list) ? list : []);
      setLoadError(null);
    } catch (err) {
      // Se conserva la lista anterior: un fallo no significa que no haya favoritos.
      setLoadError(err?.message || "No se pudieron cargar tus favoritos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadFavorites();
    }, [loadFavorites])
  );

  const handleRemoveFavorite = (vehicleId, vehicleName) => {
    setRemoveError("");
    setConfirmTarget({ id: vehicleId, name: vehicleName });
  };

  const confirmRemove = async () => {
    if (!confirmTarget || removing) return;
    setRemoving(true);
    setRemoveError("");
    try {
      await removeFavorite(confirmTarget.id);
    } catch (err) {
      // 404: ya no era favorito; solo se refresca la lista.
      if (err.status !== 404) {
        setRemoveError(err.message || "No se pudo quitar el favorito.");
        setRemoving(false);
        return;
      }
    }
    setVehicles((prev) => prev.filter((v) => v.id !== confirmTarget.id));
    setConfirmTarget(null);
    setRemoving(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={s.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safeArea} edges={["top", "bottom"]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Mis favoritos</Text>
        <View style={s.headerSpacer} />
      </View>

      {loadError && vehicles.length === 0 ? (
        <View style={s.emptyWrap}>
          <Text style={s.emptyTitle}>No pudimos cargar tus favoritos</Text>
          <Text style={s.emptyDesc}>{loadError}</Text>
          <TouchableOpacity
            style={s.exploreBtn}
            onPress={() => {
              setLoading(true);
              loadFavorites();
            }}
            activeOpacity={0.85}
          >
            <Text style={s.exploreBtnText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : vehicles.length === 0 ? (
        <View style={s.emptyWrap}>
          <View style={s.emptyIconBox}>
            <Ionicons name="heart-outline" size={28} color={theme.colors.primary} />
          </View>
          <Text style={s.emptyTitle}>Aún no tienes favoritos</Text>
          <Text style={s.emptyDesc}>
            Pulsa el corazón de cualquier vehículo del catálogo para guardarlo
            aquí.
          </Text>
          <TouchableOpacity
            style={s.exploreBtn}
            onPress={() => router.push("/(client)/(tabs)/home")}
            activeOpacity={0.85}
          >
            <Text style={s.exploreBtnText}>Explorar vehículos</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={vehicles}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={s.listContent}
          renderItem={({ item }) => {
            const img = Array.isArray(item.imageUrls) ? item.imageUrls[0] : null;
            return (
              <TouchableOpacity
                style={s.card}
                activeOpacity={0.85}
                onPress={() =>
                  router.push(`/(client)/vehicle/${item.id}`)
                }
              >
                {img ? (
                  <Image source={{ uri: img }} style={s.cardImg} />
                ) : (
                  <View style={[s.cardImg, s.cardImgPlaceholder]}>
                    <Ionicons
                      name="car-outline"
                      size={28}
                      color={theme.colors.mutedForeground}
                    />
                  </View>
                )}
                <View style={s.cardBody}>
                  <Text style={s.cardTitle}>
                    {item.nombre || `${item.brand} ${item.model} ${item.year}`}
                  </Text>
                  <Text style={s.cardMeta}>
                    {item.category} · {item.transmission}
                  </Text>
                  <Text style={s.cardPrice}>{formatMoney(item.dailyPrice)}/día</Text>
                </View>
                <TouchableOpacity
                  style={s.heartBtn}
                  onPress={() =>
                    handleRemoveFavorite(
                      item.id,
                      item.nombre || `${item.brand} ${item.model} ${item.year}`
                    )
                  }
                  activeOpacity={0.7}
                >
                  <Ionicons name="heart" size={22} color="#EF4444" />
                </TouchableOpacity>
              </TouchableOpacity>
            );
          }}
        />
      )}
      <Modal
        visible={!!confirmTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmTarget(null)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Quitar de favoritos</Text>
            <Text style={s.modalDesc}>
              {removeError || `¿Quitar ${confirmTarget?.name ?? "este vehículo"} de tus favoritos?`}
            </Text>
            <View style={s.modalActions}>
              <TouchableOpacity
                style={s.modalCancelBtn}
                onPress={() => setConfirmTarget(null)}
                activeOpacity={0.8}
              >
                <Text style={s.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.modalConfirmBtn}
                onPress={confirmRemove}
                disabled={removing}
                activeOpacity={0.85}
              >
                <Text style={s.modalConfirmText}>Quitar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F1F5F9" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  headerSpacer: { width: 22 },
  emptyWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
    gap: 10,
  },
  emptyIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  emptyDesc: {
    fontSize: 13,
    color: theme.colors.mutedForeground,
    textAlign: "center",
    lineHeight: 19,
  },
  exploreBtn: {
    marginTop: 8,
    backgroundColor: theme.colors.primary,
    borderRadius: 9999,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  exploreBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  listContent: { padding: 16, gap: 12 },
  card: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
  },
  cardImg: { width: 110, height: 96 },
  cardImgPlaceholder: {
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
  },
  cardBody: { flex: 1, padding: 12, justifyContent: "center", gap: 4 },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  cardMeta: { fontSize: 12, color: theme.colors.mutedForeground },
  cardPrice: {
    fontSize: 14,
    fontWeight: "700",
    color: theme.colors.sky600,
    marginTop: 2,
  },
  heartBtn: {
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
  },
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
