import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AppTextInput from "../ui/AppTextInput.jsx";
import AppDatePicker from "../ui/AppDatePicker.jsx";
import { theme } from "../../constants/Theme.js";
export default function AppFilterContainer({ filter, onFilter, onShowCategories, categoria }) {
  return (
    <View style={styles.searchCard}>
      <AppTextInput
        label="Buscar vehículo"
        leftIcon="search"
        placeholder="Marca, modelo o placa..."
        value={filter.search}
        onChangeText={(text) => onFilter((prev) => ({ ...prev, search: text }))}
      />

      <View style={styles.dateRow}>
        <View style={styles.dateColumn}>
          <AppDatePicker
            label="DESDE"
            value={filter.fechaInicio}
            onChangeDate={(date) =>
              onFilter((prev) => ({
                ...prev,
                fechaInicio: date,
              }))
            }
          />
        </View>

        <View style={styles.dateColumn}>
          <AppDatePicker
            label="HASTA"
            value={filter.fechaFinal}
            minimumDate={filter.fechaInicio}
            onChangeDate={(date) =>
              onFilter((prev) => ({
                ...prev,
                fechaFinal: date,
              }))
            }
          />
        </View>
      </View>

      <View style={styles.quickFiltersRow}>
        <TouchableOpacity
          style={[styles.filterPill, styles.categoryPill]}
          activeOpacity={0.7}
          onPress={() =>onShowCategories(true)}
        >
          <View style={styles.filterPillLeft}>
            <MaterialIcons
              name="category"
              size={16}
              color={theme.colors.primary}
            />
            <Text style={styles.filterPillText}>{categoria ? categoria : "Todas las categorías"}</Text>
          </View>

          <MaterialIcons
            name="keyboard-arrow-down"
            size={18}
            color={theme.colors.mutedForeground}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterPill,
            filter.favoritos && styles.filterPillActive,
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
            name="favorite"
            size={16}
            color={filter.favoritos ? "#FFFFFF" : theme.colors.black}
          />

          <Text
            style={[
              styles.filterPillText,
              filter.favoritos && styles.filterPillTextActive,
            ]}
          >
            Favoritos
          </Text>
        </TouchableOpacity>
      </View>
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
  inputLabel: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.foreground,
    marginBottom: theme.spacing[2],
  },
  searchInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.secondary,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    height: 44,
    paddingHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[4],
  },
  inputIcon: {
    marginRight: theme.spacing[2],
  },
  searchInput: {
    flex: 1,
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    color: theme.colors.foreground,
  },
  dateRow: {
    flexDirection: "row",
    gap: theme.spacing[3],
    marginBottom: theme.spacing[4],
  },
  dateColumn: {
    flex: 1,
  },
  quickFiltersRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    height: 38,
    paddingHorizontal: theme.spacing[3],
    gap: 6,
  },
  categoryPill: {
    flex: 1,
    justifyContent: "space-between",
  },
  filterPillLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
  },
  filterPillText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.foreground,
  },
  filterPillActive: {
    backgroundColor: "#000000",
    borderColor: "#000000",
  },

  filterPillTextActive: {
    color: "#FFFFFF",
  },
});
