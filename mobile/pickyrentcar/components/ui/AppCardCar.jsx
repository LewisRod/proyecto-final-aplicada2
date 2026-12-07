import {
    Image,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { router } from "expo-router";
import { theme } from "../../constants/Theme.js";
import useFavorite from "../../features/vehicle/hook/useFavorite.jsx";

const { colors, status, fontSize, fontWeight, letterSpacing, radius, shadows, spacing } =
    theme;

const STATUS_LABELS = {
    available: "Disponible",
    rented: "Rentado",
    maintenance: "Mantenimiento",
};

export default function AppCardCar({ vehicle, onView, onReserve, onFavorite }) {
    const {
        nombre,
        brand,
        model,
        year,
        category,
        transmission,
        fuelType,
        seats,
        dailyPrice,
        imageUrls = [],
        status: vehicleStatus = "available",
        photosCount,
        empresa,
    } = vehicle || {};

    const { isFavorite: favorite, toggle: toggleFavorite } = useFavorite(
        vehicle?.id,
        vehicle?.esFavorito,
    );
    const mainImage = imageUrls?.[0];
    const photoCount = photosCount ?? imageUrls?.length ?? 0;
    const isAvailable = vehicleStatus === "available";

    const goToDetail = () => {
        if (onView) {
            onView(vehicle);
            return;
        }
        if (!vehicle?.id) return;
        router.push({
            pathname: "/(client)/vehicle/[id]",
            params: { id: String(vehicle.id) },
        });
    };

    return (
        <View style={s.card}>
            <View style={s.imageWrap}>
                {mainImage ? (
                    <Image source={{ uri: mainImage }} style={s.image} resizeMode="cover" />
                ) : (
                    <View style={s.noImage}>
                        <Text style={s.noImageText}>Sin imagen</Text>
                    </View>
                )}

                <View
                    style={[
                        s.statusBadge,
                        {
                            backgroundColor: isAvailable ? status.disponible.bg : colors.secondary,
                            borderColor: isAvailable ? status.disponible.border : colors.border,
                        },
                    ]}
                >
                    <View
                        style={[
                            s.statusDot,
                            { backgroundColor: isAvailable ? status.disponible.dot : colors.mutedForeground },
                        ]}
                    />
                    <Text
                        style={[
                            s.statusText,
                            { color: isAvailable ? status.disponible.text : colors.mutedForeground },
                        ]}
                    >
                        {STATUS_LABELS[vehicleStatus] || vehicleStatus}
                    </Text>
                </View>

                <View style={s.topRight}>
                    {photoCount > 0 && (
                        <View style={s.photosBadge}>
                            <Text style={s.photosText}>{photoCount} fotos</Text>
                        </View>
                    )}
                    <TouchableOpacity
                        style={s.favBtn}
                        activeOpacity={0.7}
                        onPress={() => {
                            toggleFavorite();
                            onFavorite?.(vehicle, !favorite);
                        }}
                    >
                        <MaterialIcons
                            name={favorite ? "favorite" : "favorite-border"}
                            size={18}
                            color={favorite ? colors.destructive : colors.slate800}
                        />
                    </TouchableOpacity>
                </View>
            </View>

            <View style={s.body}>
                <Text style={s.category}>
                    {category} · {year}
                </Text>
                <Text style={s.name}>{`${brand} ${model}`}</Text>
                {nombre && (brand || model) && (
                    <Text style={s.subtitle}>
                        {nombre}
                    </Text>
                )}
                {!!empresa && (
                    <View style={s.empresa}>
                        <MaterialIcons name="business" size={13} color={colors.mutedForeground} />
                        <Text style={s.empresaText} numberOfLines={1}>{empresa}</Text>
                    </View>
                )}
            </View>

            <View style={s.footer}>
                <View style={s.specs}>
                    <View style={s.spec}>
                        <MaterialIcons name="settings" size={14} color={colors.mutedForeground} />
                        <Text style={s.specText}>{transmission || "Automático"}</Text>
                    </View>
                    <View style={s.spec}>
                        <MaterialIcons name="local-gas-station" size={14} color={colors.mutedForeground} />
                        <Text style={s.specText}>{fuelType || "Gasolina"}</Text>
                    </View>
                    <View style={s.spec}>
                        <MaterialIcons name="people" size={14} color={colors.mutedForeground} />
                        <Text style={s.specText}>{seats ?? 5} pasajeros</Text>
                    </View>
                </View>

                <View style={s.priceRow}>
                    <View>
                        <Text style={s.priceLabel}>DESDE</Text>
                        <Text style={s.price}>
                            ${dailyPrice}
                            <Text style={s.priceUnit}> / día</Text>
                        </Text>
                    </View>

                    {onReserve ? (
                        <View style={s.actionsRow}>
                            <TouchableOpacity
                                style={s.detailBtn}
                                activeOpacity={0.8}
                                onPress={goToDetail}
                            >
                                <Text style={s.detailBtnText}>Ver</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[s.viewBtn, !isAvailable && s.btnDisabled]}
                                activeOpacity={0.8}
                                disabled={!isAvailable}
                                onPress={() => onReserve(vehicle)}
                            >
                                <Text style={s.viewBtnText}>Reservar</Text>
                                <MaterialIcons name="arrow-forward" size={14} color={colors.primaryForeground} />
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <TouchableOpacity
                            style={s.viewBtn}
                            activeOpacity={0.8}
                            onPress={goToDetail}
                        >
                            <Text style={s.viewBtnText}>Ver vehículo</Text>
                            <MaterialIcons name="arrow-forward" size={14} color={colors.primaryForeground} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    card: {
        borderRadius: radius.xl,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.card,
        ...shadows.sm,
    },
    imageWrap: {
        position: "relative",
        height: 192,
        width: "100%",
        backgroundColor: colors.secondary,
        overflow: "hidden",
    },
    image: {
        width: "100%",
        height: "100%",
    },
    noImage: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    noImageText: {
        color: colors.mutedForeground,
        fontSize: fontSize.sm,
    },
    statusBadge: {
        position: "absolute",
        top: spacing[3],
        left: spacing[3],
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[1] + 2,
        paddingHorizontal: spacing[2] + 2,
        paddingVertical: spacing[1],
        borderRadius: radius.full,
        borderWidth: 1,
        ...shadows.sm,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusText: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.semibold,
    },
    topRight: {
        position: "absolute",
        top: spacing[3],
        right: spacing[3],
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[2],
    },
    photosBadge: {
        backgroundColor: colors.white,
        paddingHorizontal: spacing[2] + 2,
        paddingVertical: spacing[1],
        borderRadius: radius.full,
        ...shadows.sm,
    },
    photosText: {
        fontSize: 10,
        fontWeight: fontWeight.semibold,
        color: colors.slate800,
    },
    favBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: colors.white,
        alignItems: "center",
        justifyContent: "center",
        ...shadows.sm,
    },
    body: {
        paddingHorizontal: spacing[4],
        paddingTop: spacing[3],
        paddingBottom: spacing[2],
        gap: spacing[1],
    },
    category: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.semibold,
        color: colors.mutedForeground,
        textTransform: "uppercase",
        letterSpacing: letterSpacing.wide,
    },
    name: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.foreground,
        lineHeight: 22,
    },
    empresa: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
    empresaText: { flexShrink: 1, fontSize: fontSize.xs, color: colors.mutedForeground },
    subtitle: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.medium,
        color: colors.sky700,
        fontStyle: "italic",
    },
    footer: {
        paddingHorizontal: spacing[4],
        paddingTop: spacing[1],
        paddingBottom: spacing[4],
        gap: spacing[3],
    },
    specs: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing[4],
        rowGap: spacing[2],
    },
    spec: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[1] + 2,
    },
    specText: {
        fontSize: fontSize.xs,
        color: colors.mutedForeground,
    },
    priceRow: {
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: spacing[3],
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingTop: spacing[3],
    },
    priceLabel: {
        fontSize: 10,
        fontWeight: fontWeight.semibold,
        color: colors.mutedForeground,
        textTransform: "uppercase",
        letterSpacing: letterSpacing.wide,
        marginBottom: 2,
    },
    price: {
        fontSize: fontSize.xl,
        fontWeight: fontWeight.bold,
        color: colors.foreground,
    },
    priceUnit: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.normal,
        color: colors.mutedForeground,
    },
    actionsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[2],
    },
    detailBtn: {
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.secondary,
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
        borderRadius: radius.full,
    },
    detailBtnText: {
        color: colors.foreground,
        fontSize: fontSize.xs,
        fontWeight: fontWeight.semibold,
    },
    viewBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[1] + 2,
        backgroundColor: colors.primary,
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[2],
        borderRadius: radius.full,
    },
    btnDisabled: {
        opacity: 0.45,
    },
    viewBtnText: {
        color: colors.primaryForeground,
        fontSize: fontSize.xs,
        fontWeight: fontWeight.medium,
    },
});