import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Modal,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { theme } from "../../../constants/Theme.js";
import useVehicle from "../../../features/vehicle/hook/useVehicle.jsx";
import AppCardCar from "../../../components/ui/AppCardCar";
import AppFilterContainer from "../../../components/ui/AppFilterContainer.jsx";
import AppCardCarSkeleton from "../../../components/ui/AppCardCarSkeleton.jsx";

export default function Vehicle() {
  const navigation = useNavigation();

  const SORT = [
    { label: "Vehículo recientes", sort: "recientes" },
    { label: "Vehículo Antiguos", sort: "antiguos" },
    { label: "Menor Precio", sort: "precio_asc" },
    { label: "Mayor Precio", sort: "precio_desc" },
    { label: "Año Reciente", sort: "anio_desc" },
    { label: "Año Antiguo", sort: "anio_asc" },
  ];

  const [filter, setFilter] = useState({
    search: "",
    fechaInicio: "",
    fechaFinal: "",
    sort: "",
    categoria: "",
    favoritos: false,
  });

  // Fechas elegidas en el Home (o vacías para quitar el filtro).
  const params = useLocalSearchParams();
  useEffect(() => {
    if (params.fechaInicio === undefined && params.fechaFinal === undefined) return;
    setFilter((prev) => ({
      ...prev,
      fechaInicio: String(params.fechaInicio ?? ""),
      fechaFinal: String(params.fechaFinal ?? ""),
    }));
  }, [params.fechaInicio, params.fechaFinal]);

  const { vehicles, isLoadingVehicles } = useVehicle(null, filter);
  const { vehicles: allVehicles } = useVehicle(null, {});

  const [categories, setCategories] = useState([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showSortModal, setShowSortModal] = useState(false);

  useEffect(() => {
    if (!allVehicles?.length) return;
    const uniqueCategories = [
      ...new Set(allVehicles.map((v) => v.category).filter(Boolean)),
    ];

    setCategories(uniqueCategories);
  }, [allVehicles]);

  const irAReservar = (v) => {
    navigation.navigate("reserve", {
      id: v.id,
      nombre: v.nombre || "",
      brand: v.brand || "",
      model: v.model || "",
      category: v.category || "",
      year: String(v.year || ""),
      plate: v.plate || "",
      dailyPrice: String(v.dailyPrice || 0),
      status: v.status || "available",
    });
  };

  const activeSortLabel = filter.sort
    ? (SORT.find((item) => item.sort === filter.sort)?.label ?? SORT[0].label)
    : SORT[0].label;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <FlatList
        contentContainerStyle={styles.container}
        ListHeaderComponent={
          <>
            <View style={styles.headerSection}>
              <Text style={styles.eyebrow}>CATÁLOGO</Text>
              <Text style={styles.title}>
                Encuentra tu{"\n"}próximo vehículo
              </Text>
            </View>

            <AppFilterContainer
              filter={filter}
              onFilter={setFilter}
              onShowCategories={setShowCategoryModal}
              categoria={filter.categoria}
            />

            <View style={styles.resultsBar}>
              <Text style={styles.resultsCountText}>
                <Text style={styles.resultsCountBold}>{vehicles.length}</Text>{" "}
                vehículos disponibles
              </Text>

              <TouchableOpacity
                style={styles.sortPill}
                activeOpacity={0.7}
                onPress={() => setShowSortModal(true)}
              >
                <MaterialIcons
                  name="tune"
                  size={15}
                  color={theme.colors.primary}
                />

                <Text style={styles.sortPillText}>{activeSortLabel}</Text>

                <MaterialIcons
                  name="keyboard-arrow-down"
                  size={16}
                  color={theme.colors.mutedForeground}
                />
              </TouchableOpacity>
            </View>
          </>
        }
        keyExtractor={(item) => String(item.id)}
        data={vehicles}
        renderItem={({ item }) => (
          <AppCardCar vehicle={item} onReserve={irAReservar} />
        )}
        ItemSeparatorComponent={() => <View style={styles.cardSeparator} />}
        ListEmptyComponent={
          isLoadingVehicles ? (
            <View style={{ gap: theme.spacing[4] }}>
              <AppCardCarSkeleton />
              <AppCardCarSkeleton />
              <AppCardCarSkeleton />
            </View>
          ) : (
            <Text style={styles.emptyText}>No se encontraron vehículos.</Text>
          )
        }
      />

      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowCategoryModal(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderText}>
                <Text style={styles.modalEyebrow}>PREFERENCIAS</Text>
                <Text style={styles.modalTitle}>Tipo de vehículo</Text>
                <Text style={styles.modalSubtitle}>
                  Selecciona una categoría para explorar.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowCategoryModal(false)}
              >
                <MaterialIcons
                  name="close"
                  size={20}
                  color={theme.colors.mutedForeground}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.optionList}>
              <TouchableOpacity
                style={[
                  styles.optionItem,
                  !filter.categoria && styles.optionItemSelected,
                ]}
                activeOpacity={0.7}
                onPress={() => {
                  setFilter((prev) => ({ ...prev, categoria: "" }));
                  setShowCategoryModal(false);
                }}
              >
                <View
                  style={[
                    styles.optionIconBox,
                    !filter.categoria && styles.optionIconBoxSelected,
                  ]}
                >
                  <MaterialIcons
                    name="grid-view"
                    size={19}
                    color={
                      !filter.categoria
                        ? theme.colors.primaryForeground
                        : theme.colors.primary
                    }
                  />
                </View>

                <Text
                  style={[
                    styles.optionText,
                    !filter.categoria && styles.optionTextSelected,
                  ]}
                >
                  Todas las categorías
                </Text>

                {!filter.categoria ? (
                  <MaterialIcons
                    name="check-circle"
                    size={20}
                    color={theme.colors.primary}
                  />
                ) : (
                  <MaterialIcons
                    name="chevron-right"
                    size={20}
                    color={theme.colors.mutedForeground}
                  />
                )}
              </TouchableOpacity>

              {categories.map((item, index) => {
                const selected = filter.categoria === item;

                return (
                  <TouchableOpacity
                    key={`${item}-${index}`}
                    style={[
                      styles.optionItem,
                      selected && styles.optionItemSelected,
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      setFilter((prev) => ({ ...prev, categoria: item }));
                      setShowCategoryModal(false);
                    }}
                  >
                    <View
                      style={[
                        styles.optionIconBox,
                        selected && styles.optionIconBoxSelected,
                      ]}
                    >
                      <MaterialIcons
                        name="directions-car"
                        size={19}
                        color={
                          selected
                            ? theme.colors.primaryForeground
                            : theme.colors.primary
                        }
                      />
                    </View>

                    <Text
                      style={[
                        styles.optionText,
                        selected && styles.optionTextSelected,
                      ]}
                    >
                      {item}
                    </Text>

                    {selected ? (
                      <MaterialIcons
                        name="check-circle"
                        size={20}
                        color={theme.colors.primary}
                      />
                    ) : (
                      <MaterialIcons
                        name="chevron-right"
                        size={20}
                        color={theme.colors.mutedForeground}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showSortModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowSortModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowSortModal(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderText}>
                <Text style={styles.modalEyebrow}>ORGANIZACIÓN</Text>
                <Text style={styles.modalTitle}>Ordenar vehículos</Text>
                <Text style={styles.modalSubtitle}>
                  Elige cómo quieres visualizar los resultados.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowSortModal(false)}
              >
                <MaterialIcons
                  name="close"
                  size={20}
                  color={theme.colors.mutedForeground}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.optionList}>
              {SORT.map((item) => {
                const selected = filter.sort === item.sort;

                return (
                  <TouchableOpacity
                    key={item.sort}
                    style={[
                      styles.optionItem,
                      selected && styles.optionItemSelected,
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      setFilter((prev) => ({
                        ...prev,
                        sort: item.sort,
                      }));
                      setShowSortModal(false);
                    }}
                  >
                    <View
                      style={[
                        styles.optionIconBox,
                        selected && styles.optionIconBoxSelected,
                      ]}
                    >
                      <MaterialIcons
                        name="sort"
                        size={19}
                        color={
                          selected
                            ? theme.colors.primaryForeground
                            : theme.colors.mutedForeground
                        }
                      />
                    </View>

                    <Text
                      style={[
                        styles.optionText,
                        selected && styles.optionTextSelected,
                      ]}
                    >
                      {item.label}
                    </Text>

                    {selected && (
                      <MaterialIcons
                        name="check-circle"
                        size={20}
                        color={theme.colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  container: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[8],
  },
  headerSection: {
    marginBottom: theme.spacing[5],
  },
  eyebrow: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.mutedForeground,
    letterSpacing: theme.letterSpacing.eyebrow,
    textTransform: "uppercase",
    marginBottom: theme.spacing[2],
  },
  title: {
    fontFamily: theme.fontFamily.heading,
    fontSize: theme.fontSize["3xl"],
    fontWeight: theme.fontWeight.extrabold,
    color: theme.colors.foreground,
    lineHeight: 36,
    letterSpacing: theme.letterSpacing.tight,
    marginBottom: theme.spacing[3],
  },
  resultsBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing[4],
  },
  resultsCountText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    color: theme.colors.mutedForeground,
  },
  resultsCountBold: {
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.foreground,
  },
  sortPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    height: 34,
    paddingHorizontal: theme.spacing[3],
    gap: 6,
  },
  sortPillText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.foreground,
  },
  cardSeparator: {
    height: theme.spacing[4],
  },
  emptyText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    color: theme.colors.mutedForeground,
    textAlign: "center",
    marginTop: theme.spacing[5],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.colors.overlayDrawer,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: theme.spacing[5],
  },
  modalContent: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius["3xl"],
    padding: theme.components.dialogPadding,
    ...theme.shadows.xl,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: theme.spacing[3],
    marginBottom: theme.spacing[5],
  },
  modalHeaderText: {
    flex: 1,
  },
  modalEyebrow: {
    fontFamily: theme.fontFamily.sans,
    fontSize: 10,
    fontWeight: theme.fontWeight.extrabold,
    letterSpacing: theme.letterSpacing.eyebrow,
    textTransform: "uppercase",
    color: theme.colors.mutedForeground,
    marginBottom: theme.spacing[1],
  },
  modalTitle: {
    fontFamily: theme.fontFamily.heading,
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.extrabold,
    color: theme.colors.foreground,
    letterSpacing: theme.letterSpacing.tight,
  },
  modalSubtitle: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    lineHeight: theme.lineHeight.tight,
    color: theme.colors.mutedForeground,
    marginTop: theme.spacing[1],
  },
  closeButton: {
    width: theme.components.iconSize,
    height: theme.components.iconSize,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.secondary,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  optionList: {
    gap: theme.spacing[2],
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 54,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.secondary,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: theme.spacing[3],
  },
  optionItemSelected: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.primary,
  },
  optionIconBox: {
    width: theme.components.iconSize,
    height: theme.components.iconSize,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  optionIconBoxSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  optionText: {
    flex: 1,
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    optionText: {
      flex: 1,
      fontFamily: theme.fontFamily.sans,
      fontSize: theme.fontSize.sm,
      fontWeight: theme.fontWeight.semibold,
      color: theme.colors.foreground,
    },
    optionTextSelected: {
      fontWeight: theme.fontWeight.bold,
      color: theme.colors.primary,
    },
    color: theme.colors.primary,
  },
  modalButton: {
    marginTop: theme.spacing[5],
    height: 44,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  modalButtonText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.primaryForeground,
  },
});
