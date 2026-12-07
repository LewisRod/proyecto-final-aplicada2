import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../../../../constants/Theme.js";
import { router, useLocalSearchParams } from "expo-router";
import useVehicle from "../../../../features/vehicle/hook/useVehicle.jsx";
import useFavorite from "../../../../features/vehicle/hook/useFavorite.jsx";
import AppPhotosSlider from "../../../../components/ui/AppPhotosSlider.jsx";
import CarDetailsSkeleton from "../../../../components/ui/AppCarDetailSkeleton";
import { SafeAreaView } from "react-native-safe-area-context";

export default function VehicleDetailScreen() {
  const { id } = useLocalSearchParams();
  const { vehicle, isLoadingVehicle } = useVehicle(id, {});
  const { isFavorite, toggle: toggleFavorite } = useFavorite(
    vehicle?.id,
    vehicle?.esFavorito,
  );

  const isAvailable = (vehicle?.status || "available") === "available";

  const irAReservar = () => {
    if (!vehicle?.id) return;
    router.push({
      pathname: "/(client)/(tabs)/reserve",
      params: {
        id: String(vehicle.id),
        nombre: vehicle.nombre || "",
        brand: vehicle.brand || "",
        model: vehicle.model || "",
        category: vehicle.category || "",
        year: String(vehicle.year || ""),
        plate: vehicle.plate || "",
        dailyPrice: String(vehicle.dailyPrice || 0),
        status: vehicle.status || "available",
      },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {isLoadingVehicle ? (
        <CarDetailsSkeleton />
      ) : (
        <>
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <Ionicons
                name="arrow-back"
                size={20}
                color={theme.colors.foreground}
              />
              <Text style={styles.backText}>Volver</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.favoriteButton}
              onPress={toggleFavorite}
              activeOpacity={0.7}
            >
              <Ionicons
                name={isFavorite ? "heart" : "heart-outline"}
                size={16}
                color={theme.colors.destructive}
              />
              <Text style={styles.favoriteText}>Favorito</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <AppPhotosSlider vehicle={vehicle} />

            <View style={styles.titleSection}>
              <View style={styles.metaRow}>
                <Text style={styles.categoryText}>
                  {vehicle?.category} · {vehicle?.year}
                </Text>
              </View>

              <Text style={styles.vehicleTitle}>
                {vehicle?.brand} {vehicle?.model}
              </Text>
              {!!vehicle?.empresa && (
                <View style={styles.empresaRow}>
                  <Ionicons name="business-outline" size={15} color={theme.colors.mutedForeground} />
                  <Text style={styles.empresaText}>
                    Ofrecido por <Text style={styles.empresaNombre}>{vehicle.empresa}</Text>
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.specsCard}>
              <View style={styles.specsHeader}>
                <Text style={styles.specsTitle}>Especificaciones</Text>
                <Text style={styles.specsSubtitle}>Ficha técnica</Text>
              </View>

              <View style={styles.specsGrid}>
                <View style={styles.specItem}>
                  <View style={styles.specLabelRow}>
                    <Ionicons
                      name="settings-outline"
                      size={15}
                      color={theme.colors.mutedForeground}
                    />
                    <Text style={styles.specLabel}>TRANSMISIÓN</Text>
                  </View>
                  <Text style={styles.specValue}>{vehicle?.transmission}</Text>
                </View>

                <View style={styles.specItem}>
                  <View style={styles.specLabelRow}>
                    <Ionicons
                      name="speedometer-outline"
                      size={15}
                      color={theme.colors.mutedForeground}
                    />
                    <Text style={styles.specLabel}>COMBUSTIBLE</Text>
                  </View>
                  <Text style={styles.specValue}>{vehicle?.fuelType}</Text>
                </View>

                <View style={styles.specItem}>
                  <View style={styles.specLabelRow}>
                    <Ionicons
                      name="color-palette-outline"
                      size={15}
                      color={theme.colors.mutedForeground}
                    />
                    <Text style={styles.specLabel}>COLOR</Text>
                  </View>
                  <Text style={styles.specValue}>{vehicle?.color}</Text>
                </View>

                <View style={styles.specItem}>
                  <View style={styles.specLabelRow}>
                    <Ionicons
                      name="people-outline"
                      size={15}
                      color={theme.colors.mutedForeground}
                    />
                    <Text style={styles.specLabel}>ASIENTOS</Text>
                  </View>
                  <Text style={styles.specValue}>{vehicle?.seats}</Text>
                </View>
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <View>
              <Text style={styles.rateLabel}>TARIFA</Text>
              <View style={styles.rateRow}>
                <Text style={styles.ratePrice}>{vehicle?.dailyPrice}</Text>
                <Text style={styles.ratePeriod}> / día</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.reserveButton, !isAvailable && styles.reserveButtonDisabled]}
              activeOpacity={0.85}
              disabled={!isAvailable}
              onPress={irAReservar}
            >
              <Text style={styles.reserveButtonText}>
                {isAvailable ? "Reservar ahora" : "No disponible"}
              </Text>
              <Ionicons
                name="arrow-forward"
                size={16}
                color={theme.colors.primaryForeground}
              />
            </TouchableOpacity>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing[5],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
  },
  backText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.foreground,
  },
  favoriteButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
  },
  favoriteText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.foreground,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing[5],
    paddingBottom: theme.spacing[10],
  },
  titleSection: {
    marginTop: theme.spacing[5],
    marginBottom: theme.spacing[5],
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing[1],
  },
  empresaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  empresaText: { flexShrink: 1, fontSize: 14, color: theme.colors.mutedForeground },
  empresaNombre: { fontWeight: "600", color: theme.colors.foreground },
  categoryText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.mutedForeground,
    letterSpacing: theme.letterSpacing.wider,
  },
  vehicleTitle: {
    fontFamily: theme.fontFamily.heading,
    fontSize: theme.fontSize["2xl"],
    fontWeight: theme.fontWeight.extrabold,
    color: theme.colors.foreground,
    letterSpacing: theme.letterSpacing.tight,
  },
  specsCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius["3xl"],
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing[5],
  },
  specsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing[4],
  },
  specsTitle: {
    fontFamily: theme.fontFamily.heading,
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.extrabold,
    color: theme.colors.foreground,
  },
  specsSubtitle: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.mutedForeground,
  },
  specsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: theme.spacing[3],
  },
  specItem: {
    width: "48%",
    backgroundColor: theme.colors.mutedBg50,
    borderRadius: theme.radius.xl,
    padding: theme.spacing[3],
  },
  specLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: theme.spacing[1],
  },
  specLabel: {
    fontFamily: theme.fontFamily.sans,
    fontSize: 10,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.mutedForeground,
    letterSpacing: theme.letterSpacing.wide,
  },
  specValue: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.foreground,
    marginLeft: 21,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing[5],
    paddingVertical: theme.spacing[4],
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  rateLabel: {
    fontFamily: theme.fontFamily.sans,
    fontSize: 10,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.mutedForeground,
    letterSpacing: theme.letterSpacing.wider,
    marginBottom: 2,
  },
  rateRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  ratePrice: {
    fontFamily: theme.fontFamily.heading,
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.extrabold,
    color: theme.colors.foreground,
    letterSpacing: theme.letterSpacing.tight,
  },
  ratePeriod: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.mutedForeground,
  },
  reserveButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing[6],
    paddingVertical: theme.spacing[3] + 2,
    borderRadius: theme.radius.full,
    ...theme.shadows.sm,
  },
  reserveButtonDisabled: {
    opacity: 0.45,
  },
  reserveButtonText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.primaryForeground,
  },
});