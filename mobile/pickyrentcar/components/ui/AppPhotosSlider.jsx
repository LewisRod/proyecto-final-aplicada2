import { View, Image, Text, StyleSheet, TouchableOpacity } from "react-native";
import { theme } from "../../constants/Theme.js";
import { useEffect, useState } from "react";
import { MaterialIcons } from "@expo/vector-icons";

function getStatusConfig(status) {
  const normalized = String(status || "").toLowerCase().trim();

  switch (normalized) {
    case "available":
    case "disponible":
      return {
        label: "Disponible",
        bg: theme.status.disponible.bg,
        border: theme.status.disponible.border,
        dot: theme.status.activa.dot,
        text: theme.status.disponible.text,
      };
    case "in_use":
    case "en_uso":
    case "activa":
      return {
        label: "En uso",
        bg: theme.status.finalizada.bg,
        border: theme.status.finalizada.border,
        dot: theme.status.finalizada.dot,
        text: theme.status.finalizada.text,
      };
    case "maintenance":
    case "mantenimiento":
    case "pendiente":
      return {
        label: "Mantenimiento",
        bg: theme.status.pendiente.bg,
        border: theme.status.pendiente.border,
        dot: theme.status.pendiente.dot,
        text: theme.status.pendiente.text,
      };
    default:
      return {
        label: status || "Sin estado",
        bg: theme.colors.secondary,
        border: theme.colors.border,
        dot: theme.colors.mutedForeground,
        text: theme.colors.foreground,
      };
  }
}

export default function AppPhotosSlider({ vehicle }) {
  const photos = vehicle?.imageUrls?.length ? vehicle.imageUrls : [];
  const [index, setIndex] = useState(0);

  const total = photos.length;
  const safeIndex = total > 0 ? index % total : 0;
  const statusConfig = getStatusConfig(vehicle?.status);

  const handlePrev = () => {
    if (total <= 1) return;
    setIndex((prev) => (prev === 0 ? total - 1 : prev - 1));
  };

  const handleNext = () => {
    if (total <= 1) return;
    setIndex((prev) => (prev === total - 1 ? 0 : prev + 1));
  };

  useEffect(() => {
    if (total <= 1) return;
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % total);
    }, 5000);
    return () => clearInterval(interval);
  }, [total]);

  return (
    <View style={styles.imageWrapper}>
      {total > 0 ? (
        <>
          <Image
            source={{ uri: photos[safeIndex] }}
            style={styles.vehicleImage}
            resizeMode="cover"
          />
          <View pointerEvents="none" style={styles.imageFilter} />
        </>
      ) : (
        <View style={styles.emptyImage}>
          <MaterialIcons
            name="directions-car"
            size={40}
            color={theme.colors.mutedForeground}
          />
          <Text style={styles.emptyText}>Sin fotos disponibles</Text>
        </View>
      )}
      {vehicle?.status ? (
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: statusConfig.bg,
              borderColor: statusConfig.border,
            },
          ]}
        >
          <View style={[styles.statusDot, { backgroundColor: statusConfig.dot }]} />
          <Text style={[styles.statusText, { color: statusConfig.text }]}>
            {statusConfig.label}
          </Text>
        </View>
      ) : null}
      {total > 0 && (
        <View style={styles.counterBadge}>
          <Text style={styles.counterText}>
            {safeIndex + 1} / {total}
          </Text>
        </View>
      )}
      {total > 1 && (
        <>
          <TouchableOpacity
            style={[styles.navButton, styles.prevButton]}
            onPress={handlePrev}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="arrow-left"
              size={22}
              color={theme.colors.foreground}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navButton, styles.nextButton]}
            onPress={handleNext}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="arrow-right"
              size={22}
              color={theme.colors.foreground}
            />
          </TouchableOpacity>

          <View style={styles.dotsContainer}>
            {photos.map((_, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => setIndex(i)}
                activeOpacity={0.8}
                style={[
                  styles.dot,
                  i === safeIndex ? styles.activeDot : styles.inactiveDot,
                ]}
              />
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  imageWrapper: {
    width: "100%",
    height: 230,
    borderRadius: theme.radius["3xl"],
    overflow: "hidden",
    backgroundColor: theme.colors.secondary,
    position: "relative",
  },
  vehicleImage: {
    width: "100%",
    height: "100%",
  },
  imageFilter: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 23, 0.14)",
  },
  emptyImage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing[1],
  },
  emptyText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.mutedForeground,
  },
  statusBadge: {
    position: "absolute",
    top: theme.spacing[3],
    left: theme.spacing[3],
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 5,
    borderRadius: theme.radius.full,
    borderWidth: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: theme.radius.full,
  },
  statusText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
  },
  counterBadge: {
    position: "absolute",
    top: theme.spacing[3],
    right: theme.spacing[3],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 4,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.navbarBg90,
    ...theme.shadows.sm,
  },
  counterText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.foreground,
  },
  navButton: {
    position: "absolute",
    top: "50%",
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.navbarBg90,
    alignItems: "center",
    justifyContent: "center",
    ...theme.shadows.md,
  },
  prevButton: {
    left: theme.spacing[3],
  },
  nextButton: {
    right: theme.spacing[3],
  },
  dotsContainer: {
    position: "absolute",
    bottom: theme.spacing[3],
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.black,
    ...theme.shadows.sm,
  },
  dot: {
    height: 6,
    borderRadius: theme.radius.full,
  },
  activeDot: {
    width: 18,
    backgroundColor: theme.colors.white,
  },
  inactiveDot: {
    width: 6,
    backgroundColor: theme.colors.white40,
  },
});