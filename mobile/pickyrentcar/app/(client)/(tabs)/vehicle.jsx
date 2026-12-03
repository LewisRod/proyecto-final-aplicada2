// screens/Vehicle.js (o CatalogScreen.js)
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
import { theme } from "../../../constants/Theme.js";
import useVehicle from "../../../features/vehicle/hook/useVehicle.jsx";
import AppCardCar from "../../../components/ui/AppCardCar";
import AppFilterContainer from "../../../components/ui/AppFilterContainer.jsx";
import AppCardCarSkeleton from "../../../components/ui/AppCardCarSkeleton.jsx";

export default function Vehicle() {
  const SORT = [
    { label: "Vehiculo recientes", sort: "recientes" },
    { label: "Vehiculo Antiguos", sort: "antiguos" },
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

              <TouchableOpacity style={styles.sortPill} activeOpacity={0.7} onPress={() => setShowSortModal(true)}>
                <MaterialIcons
                  name="tune"
                  size={15}
                  color={theme.colors.primary}
                />

                <Text style={styles.sortPillText}>{filter.sort ? SORT.find(prev => prev.sort === filter.sort).label : SORT[0].label}</Text>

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
        renderItem={({ item }) => <AppCardCar vehicle={item} />}
        ListEmptyComponent={
          !isLoadingVehicles ? (
            <View style={{ gap: 16 }}>
              <AppCardCarSkeleton />
              <AppCardCarSkeleton />
              <AppCardCarSkeleton />
            </View>
          ) : (
            <Text style={{ textAlign: "center", marginTop: 20 }}>
              No se encontraron vehículos.
            </Text>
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
            {/* Encabezado */}
            <View style={styles.modalHeader}>
              <View>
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
                <MaterialIcons name="close" size={21} color="#555" />
              </TouchableOpacity>
            </View>

            {/* Categorías */}
            <View style={styles.categoryList}>
              {categories.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.categoryItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    setFilter((prev) => ({ ...prev, categoria: item }));
                    setShowCategoryModal(false);
                  }}
                >
                  <View style={styles.categoryIcon}>
                    <MaterialIcons
                      name="directions-car"
                      size={21}
                      color={theme.colors.primary}
                    />
                  </View>

                  <Text style={styles.categoryText}>{item}</Text>

                  <MaterialIcons
                    name="chevron-right"
                    size={22}
                    color={theme.colors.mutedForeground}
                  />
                </TouchableOpacity>
              ))}
            </View>

            {/* Acción */}
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => setShowCategoryModal(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.modalButtonText}>Cerrar</Text>
            </TouchableOpacity>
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
              <View>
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
                <MaterialIcons name="close" size={21} color="#555" />
              </TouchableOpacity>
            </View>

            <View style={styles.categoryList}>
              {SORT.map((item) => {
                const selected = filter.sort === item.sort;

                return (
                  <TouchableOpacity
                    key={item.sort}
                    style={[
                      styles.sortOption,
                      selected && styles.sortOptionSelected,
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
                    <View style={styles.sortOptionIcon}>
                      <MaterialIcons
                        name="sort"
                        size={20}
                        color={
                          selected
                            ? theme.colors.primary
                            : theme.colors.mutedForeground
                        }
                      />
                    </View>

                    <Text
                      style={[
                        styles.categoryText,
                        selected && styles.sortOptionTextSelected,
                      ]}
                    >
                      {item.label}
                    </Text>

                    {selected && (
                      <MaterialIcons
                        name="check-circle"
                        size={21}
                        color={theme.colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => {
                setFilter((prev) => ({ ...prev, sort: "" }));
                setShowSortModal(false);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.modalButtonText}>Restablecer orden</Text>
            </TouchableOpacity>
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

  // 1. Cabecera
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
  subtitle: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.normal,
    color: theme.colors.mutedForeground,
    lineHeight: theme.lineHeight.tight,
    marginBottom: theme.spacing[4],
  },

  // 2. Badges
  badgesContainer: {
    alignItems: "flex-start",
    gap: theme.spacing[2],
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 6,
    gap: theme.spacing[2],
  },
  badgeText: {
    fontFamily: theme.fontFamily.sans,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.mutedForeground,
  },

  // 5. Barra de resultados
  resultsBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing[3],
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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 18, 30, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },

  modalContent: {
    width: "100%",
    backgroundColor: theme.colors.card,
    borderRadius: 24,
    padding: 22,
    elevation: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 24,
  },

  modalEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: theme.colors.primary,
    marginBottom: 7,
  },

  modalTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: theme.colors.foreground,
  },

  modalSubtitle: {
    fontSize: 12,
    color: theme.colors.mutedForeground,
    marginTop: 6,
  },

  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },

  categoryList: {
    gap: 10,
  },

  categoryItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    borderRadius: 15,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 12,
  },

  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.card,
    alignItems: "center",
    justifyContent: "center",
  },

  categoryText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.foreground,
  },

  modalButton: {
    marginTop: 22,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  modalButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  sortOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    minHeight: 66,
    borderRadius: 15,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 12,
  },

  sortOptionSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary + "12",
  },

  sortOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.card,
    alignItems: "center",
    justifyContent: "center",
  },

  sortOptionTextSelected: {
    color: theme.colors.primary,
    fontWeight: "800",
  },
});
