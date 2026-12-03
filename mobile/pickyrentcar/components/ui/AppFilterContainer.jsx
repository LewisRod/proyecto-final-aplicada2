import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AppTextInput from "../ui/AppTextInput.jsx";
import AppDatePicker from "../ui/AppDatePicker.jsx";
import { theme } from "../../constants/Theme.js";
import { useState } from "react";

export default function AppFilterContainer({
  filter,
  onFilter,
  onShowCategories,
  categoria,
}) {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [activeDateField, setActiveDateField] = useState("fechaInicio");

  const formatDate = (date) => {
    if (!date) return "Seleccionar";
    const [year, month, day] = date.split("-");
    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
    ).toLocaleDateString("es-DO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <View style={styles.searchCard}>
      <AppTextInput
        label="Buscar vehículo"
        leftIcon="search"
        placeholder="Marca, modelo o placa..."
        value={filter.search}
        onChangeText={(text) => onFilter((prev) => ({ ...prev, search: text }))}
        style={styles.searchInputSpacing}
      />

      <View style={styles.dateRow}>
        <TouchableOpacity
          style={styles.dateInput}
          activeOpacity={0.7}
          onPress={() => {
            setActiveDateField("fechaInicio");
            setShowDatePicker(true);
          }}
        >
          <Text style={styles.dateLabel}>DESDE</Text>

          <View style={styles.dateInputBox}>
            <MaterialIcons
              name="calendar-today"
              size={18}
              color={theme.colors.mutedForeground}
            />
            <Text
              style={[
                styles.dateValue,
                !filter.fechaInicio && styles.datePlaceholder,
              ]}
              numberOfLines={1}
            >
              {formatDate(filter.fechaInicio)}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dateInput}
          activeOpacity={0.7}
          onPress={() => {
            setActiveDateField("fechaFinal");
            setShowDatePicker(true);
          }}
        >
          <Text style={styles.dateLabel}>HASTA</Text>

          <View style={styles.dateInputBox}>
            <MaterialIcons
              name="event"
              size={18}
              color={theme.colors.mutedForeground}
            />
            <Text
              style={[
                styles.dateValue,
                !filter.fechaFinal && styles.datePlaceholder,
              ]}
              numberOfLines={1}
            >
              {formatDate(filter.fechaFinal)}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.quickFiltersRow}>
        <TouchableOpacity
          style={[
            styles.selectControl,
            styles.categoryControl,
            categoria && styles.selectControlSelected,
          ]}
          activeOpacity={0.7}
          onPress={() => onShowCategories(true)}
        >
          <View style={styles.selectControlLeft}>
            <MaterialIcons
              name="category"
              size={18}
              color={
                categoria ? theme.colors.primary : theme.colors.mutedForeground
              }
            />
            <Text
              style={[
                styles.selectControlText,
                !categoria && styles.selectPlaceholder,
              ]}
              numberOfLines={1}
            >
              {categoria ? categoria : "Todas las categorías"}
            </Text>
          </View>

          <MaterialIcons
            name="keyboard-arrow-down"
            size={20}
            color={theme.colors.mutedForeground}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.selectControl,
            styles.favoriteControl,
            filter.favoritos && styles.favoriteControlActive,
          ]}
          activeOpacity={0.7}
          onPress={() =>
            onFilter((prev) => ({
              ...prev,
              favoritos: !prev.favoritos,
            }))
          }
        >
          <MaterialIcons
            name={filter.favoritos ? "favorite" : "favorite-border"}
            size={18}
            color={
              filter.favoritos
                ? theme.colors.primaryForeground
                : theme.colors.mutedForeground
            }
          />

          <Text
            style={[
              styles.selectControlText,
              filter.favoritos && styles.favoriteControlTextActive,
            ]}
            numberOfLines={1}
          >
            Favoritos
          </Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={showDatePicker}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowDatePicker(false)}
      >
        <Pressable
          style={styles.contentModal}
          onPress={() => setShowDatePicker(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalSubtitle}>PLANIFICA TU VIAJE</Text>
                <Text style={styles.modalTitle}>
                  {activeDateField === "fechaInicio"
                    ? "Fecha Iniciar"
                    : "Fecha Final"}
                </Text>
                <Text style={styles.modalDescription}>
                  Selecciona el día que deseas alquilar.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowDatePicker(false)}
              >
                <MaterialIcons
                  name="close"
                  size={20}
                  color={theme.colors.mutedForeground}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.calendarContainer}>
              <AppDatePicker
                label="SELECCIONA UNA FECHA"
                value={
                  activeDateField === "fechaInicio"
                    ? filter.fechaInicio
                    : filter.fechaFinal
                }
                minimumDate={new Date().toISOString().split("T")[0]}
                onChangeDate={(date) =>
                  onFilter((prev) => ({
                    ...prev,
                    [activeDateField]: date,
                  }))
                }
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  searchCard: {
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius["3xl"],
    padding: theme.components.cardPadding,
    marginBottom: theme.spacing[4],
    ...theme.shadows.sm,
  },
  searchInputSpacing: {
    marginBottom: theme.spacing[4],
  },
  dateRow: {
    flexDirection: "row",
    gap: theme.spacing[3],
    marginBottom: theme.spacing[4],
  },
  dateInput: {
    flex: 1,
    gap: theme.spacing[2],
  },
  dateLabel: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.mutedForeground,
    letterSpacing: theme.letterSpacing.wider,
  },
  dateInputBox: {
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[4],
    backgroundColor: theme.colors.secondary,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
  },
  dateValue: {
    flex: 1,
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.foreground,
  },
  datePlaceholder: {
    color: theme.colors.mutedForeground,
  },
  quickFiltersRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[3],
  },
  selectControl: {
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.secondary,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing[4],
    gap: theme.spacing[2],
  },
  categoryControl: {
    flex: 1,
    justifyContent: "space-between",
  },
  selectControlSelected: {
    borderColor: theme.colors.primary,
  },
  selectControlLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
  },
  selectControlText: {
    flexShrink: 1,
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.foreground,
  },
  selectPlaceholder: {
    color: theme.colors.mutedForeground,
  },
  favoriteControl: {
    paddingHorizontal: theme.spacing[4],
  },
  favoriteControlActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  favoriteControlTextActive: {
    color: theme.colors.primaryForeground,
    fontWeight: theme.fontWeight.semibold,
  },
  contentModal: {
    flex: 1,
    backgroundColor: theme.colors.overlayDrawer,
    justifyContent: "center",
    alignItems: "center",
    padding: theme.spacing[4],
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius["4xl"],
    padding: theme.spacing[5],
    ...theme.shadows.lg,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: theme.spacing[5],
  },
  modalSubtitle: {
    fontFamily: theme.fontFamily.sans,
    fontSize: 10,
    fontWeight: theme.fontWeight.extrabold,
    letterSpacing: theme.letterSpacing.eyebrow,
    color: theme.colors.primary,
    marginBottom: theme.spacing[1],
  },
  modalTitle: {
    fontFamily: theme.fontFamily.heading,
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.extrabold,
    color: theme.colors.foreground,
  },
  modalDescription: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    color: theme.colors.mutedForeground,
    marginTop: theme.spacing[1],
  },
  closeButton: {
    width: theme.components.iconSize,
    height: theme.components.iconSize,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  calendarContainer: {
    backgroundColor: theme.colors.card,
  },
});