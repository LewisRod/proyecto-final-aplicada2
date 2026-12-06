import { SafeAreaView } from "react-native-safe-area-context";
import {
    Image,
    Linking,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useState } from "react";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRouter } from "expo-router";
import useVehicle from "../../../features/vehicle/hook/useVehicle.jsx";
import AppCardCar from "../../../components/ui/AppCardCar.jsx";
import { theme } from "../../../constants/Theme";
import AppButton from "../../../components/ui/AppButton";
import AppDatePicker from "../../../components/ui/AppDatePicker.jsx";

const { colors, spacing, fontSize, fontWeight, letterSpacing, radius, shadows } = theme;

const HERO_IMG =
    "https://lh3.googleusercontent.com/aida-public/AB6AXuCpHEk-LijTY6dwEfbPVTYol-XzBbBfLH4W3AQT7MOJXoGTGbtfcgo5bZlR3Kjhhqe_0YOuohT52rBH9Oueomzp5bI2AnR0ozQFifpOJgk2dsP56KZCwxqDE-IRUG3tzMDndNeAB3QATx3WmE2iUNtSL8eToAAhBxpOJxuLOygIaRf7J5tqZdfJQ3e0f6mF3MZmYhC3uSzDgw2j-IteiX0EtG_IbCeUuZMAvRsA-MPhyJyeGVsFeE6Law";

const BENEFICIOS = [
    { icon: "verified-user", title: "Conduce con confianza", desc: "Vehículos inspeccionados meticulosamente antes de cada entrega para garantizar confort y máxima seguridad vial." },
    { icon: "bolt", title: "Reserva en minutos", desc: "Proceso simple, sin letra pequeña ni trámites tediosos. Elige tus fechas, confirma y viaja sin demoras." },
    { icon: "support-agent", title: "Servicio que acompaña", desc: "Soporte directo y personalizado antes, durante y después de tu alquiler por nuestro equipo en SFM." },
];

const PASOS = [
    { n: "01", title: "Elige tu vehículo", desc: "Selecciona el modelo que mejor se adapte a tu necesidad, tipo de trayecto y presupuesto." },
    { n: "02", title: "Define las fechas", desc: "Indica tus días de recogida y devolución. Te confirmamos la disponibilidad al instante." },
    { n: "03", title: "¡Ponte en marcha!", desc: "Recibe la llave en nuestro punto o solicita entrega a domicilio y empieza a disfrutar tu viaje." },
];

export default function Home() {
    const { vehicles } = useVehicle();
    const router = useRouter();

    const [fechaInicio, setFechaInicio] = useState("2025-05-18");
    const [fechaFinal, setFechaFinal] = useState("2025-05-22");
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [activeDateField, setActiveDateField] = useState("fechaInicio");

    const formatDate = (date) => {
        if (!date) return "Seleccionar";
        const [year, month, day] = date.split("-");
        return new Date(Number(year), Number(month) - 1, Number(day))
            .toLocaleDateString("es-DO", {
                day: "2-digit",
                month: "short",
                year: "numeric",
            });
    };

    const openDatePicker = (field) => {
        setActiveDateField(field);
        setShowDatePicker(true);
    };

    const changeDate = (date) => {
        if (activeDateField === "fechaInicio") {
            setFechaInicio(date);
            if (fechaFinal && date > fechaFinal) setFechaFinal(date);
        } else {
            if (fechaInicio && date < fechaInicio) return;
            setFechaFinal(date);
        }
    };

    const goToCatalog = () =>
        router.push({
            pathname: "/(client)/(tabs)/vehicle",
            params: { fechaInicio, fechaFinal },
        });

    return (
        <SafeAreaView style={s.container} edges={["top", "left", "right"]}>
            <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
                <View style={s.header}>
                    <View style={s.brand}>
                        <View style={s.logoBox}>
                            <MaterialIcons name="directions-car" size={20} color={colors.slate950} />
                        </View>
                        <Text style={s.brandName}>PickyRentCar</Text>
                    </View>
                </View>

                <View style={s.hero}>
                    <Image source={{ uri: HERO_IMG }} style={s.heroImg} resizeMode="cover" />
                    <View style={s.heroOverlay} />
                    <View style={s.heroContent}>
                        <View style={s.locationPill}>
                            <MaterialIcons name="location-on" size={14} color={colors.sky400} />
                            <Text style={s.locationText}>San Francisco de Macorís, RD</Text>
                        </View>
                        <Text style={s.heroTitle}>El vehículo ideal para tu próxima ruta.</Text>
                        <Text style={s.heroSubtitle}>
                            Reserva de forma rápida, segura y sin complicaciones. Una flota cuidada y lista para llevarte más lejos.
                        </Text>

                        <View style={s.bookingBox}>
                            <View style={s.bookingRow}>
                                <View style={s.bookingField}>
                                    <Text style={s.bookingLabel}>RECOGIDA</Text>
                                    <TouchableOpacity style={s.bookingInput} activeOpacity={0.7} onPress={() => openDatePicker("fechaInicio")}>
                                        <Text style={s.bookingValue}>{formatDate(fechaInicio)}</Text>
                                        <MaterialIcons name="expand-more" size={16} color={colors.mutedForeground} />
                                    </TouchableOpacity>
                                </View>
                                <View style={s.bookingField}>
                                    <Text style={s.bookingLabel}>DEVOLUCIÓN</Text>
                                    <TouchableOpacity style={s.bookingInput} activeOpacity={0.7} onPress={() => openDatePicker("fechaFinal")}>
                                        <Text style={s.bookingValue}>{formatDate(fechaFinal)}</Text>
                                        <MaterialIcons name="expand-more" size={16} color={colors.mutedForeground} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                            <TouchableOpacity style={s.bookingBtn} activeOpacity={0.85} onPress={goToCatalog}>
                                <Text style={s.bookingBtnText}>Ver disponibilidad</Text>
                                <MaterialIcons name="arrow-forward" size={18} color={colors.sky400} />
                            </TouchableOpacity>
                        </View>

                        <View style={s.valueProps}>
                            {["Precios transparentes", "Reserva segura", "Atención personalizada"].map((t) => (
                                <View key={t} style={s.valuePill}>
                                    <MaterialIcons name="check-circle" size={14} color={colors.emerald400} />
                                    <Text style={s.valueText}>{t}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                </View>

                <View style={s.benefitsCard}>
                    <Text style={s.eyebrowDark}>¿POR QUÉ ELEGIRNOS?</Text>
                    <Text style={s.benefitsTitle}>Ventajas para cada viaje</Text>
                    <View style={s.benefitsList}>
                        {BENEFICIOS.map((b) => (
                            <View key={b.title} style={s.benefitRow}>
                                <View style={s.benefitIcon}>
                                    <MaterialIcons name={b.icon} size={20} color={colors.white} />
                                </View>
                                <View style={s.benefitText}>
                                    <Text style={s.benefitTitle}>{b.title}</Text>
                                    <Text style={s.benefitDesc}>{b.desc}</Text>
                                </View>
                            </View>
                        ))}
                    </View>
                </View>

                {vehicles.length > 0 && (
                    <View style={s.section}>
                        <View style={s.sectionHeader}>
                            <View>
                                <Text style={s.eyebrow}>NUESTRA FLOTA</Text>
                                <Text style={s.sectionTitle}>Elige cómo quieres viajar</Text>
                            </View>
                        </View>

                    <View style={s.list}>
                        {vehicles.slice(0, 3).map((v) => (
                            <AppCardCar
                                key={v.id}
                                vehicle={v}
                                onView={(veh) => router.push(`/(client)/vehicle/${veh.id}`)}
                                onFavorite={(veh, fav) => {}}
                            />
                        ))}
                    </View>
                    
                    <AppButton
                        title="Ver más"
                        isDark={false}
                        icon={"angle-double-right"}
                        onAction={goToCatalog}
                    />
                    
                </View>
                )}

                <View style={s.stepsSection}>
                    <Text style={s.eyebrowLight}>FÁCIL Y RÁPIDO</Text>
                    <Text style={s.stepsTitle}>Tu próximo viaje en tres pasos</Text>
                    <View style={s.stepsList}>
                        {PASOS.map((p) => (
                            <View key={p.n} style={s.stepRow}>
                                <Text style={s.stepNumber}>{p.n}</Text>
                                <View style={s.stepText}>
                                    <Text style={s.stepTitle}>{p.title}</Text>
                                    <Text style={s.stepDesc}>{p.desc}</Text>
                                </View>
                            </View>
                        ))}
                    </View>
                </View>

                <View style={s.footer}>
                    <View style={s.footerBrand}>
                        <View style={s.footerLogo}>
                            <MaterialIcons name="directions-car" size={14} color={colors.slate950} />
                        </View>
                        <Text style={s.footerBrandName}>PickyRentCar</Text>
                    </View>
                    <Text style={s.footerDesc}>
                        Servicio confiable de alquiler de autos en San Francisco de Macorís. Tarifas claras, vehículos en óptimo estado y trato cercano.
                    </Text>
                    <View style={s.footerContacts}>
                        <View style={s.footerContact}>
                            <MaterialIcons name="call" size={16} color={colors.sky400} />
                            <Text style={s.footerContactText}>849-229-1027</Text>
                        </View>
                        <View style={s.footerContact}>
                            <MaterialIcons name="mail" size={16} color={colors.sky400} />
                            <Text style={s.footerContactText}>pickyrentcar2026@gmail.com</Text>
                        </View>
                        <View style={s.footerContact}>
                            <MaterialIcons name="place" size={16} color={colors.sky400} />
                            <Text style={s.footerContactText}>San Francisco de Macorís, RD</Text>
                        </View>
                    </View>
                    <View style={s.footerSocial}>
                        <TouchableOpacity
                            style={s.socialBtn}
                            activeOpacity={0.7}
                            onPress={() => Linking.openURL("https://wa.me/18093937191")}
                        >
                            <MaterialIcons name="chat" size={16} color={colors.emerald400} />
                        </TouchableOpacity>
                    </View>
                    <Text style={s.footerCopy}>© 2025 PickyRentCar. Todos los derechos reservados.</Text>
                </View>
            </ScrollView>

            <Modal
                visible={showDatePicker}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setShowDatePicker(false)}
            >
                <Pressable style={s.contentModal} onPress={() => setShowDatePicker(false)}>
                    <Pressable style={s.modalCard} onPress={() => {}}>
                        <View style={s.modalHeader}>
                            <View>
                                <Text style={s.modalSubtitle}>PLANIFICA TU VIAJE</Text>
                                <Text style={s.modalTitle}>
                                    {activeDateField === "fechaInicio" ? "Fecha de recogida" : "Fecha de devolución"}
                                </Text>
                                <Text style={s.modalDescription}>
                                    Selecciona el día que deseas alquilar.
                                </Text>
                            </View>
                            <TouchableOpacity style={s.closeButton} onPress={() => setShowDatePicker(false)}>
                                <MaterialIcons name="close" size={20} color={colors.mutedForeground} />
                            </TouchableOpacity>
                        </View>
                        <View style={s.calendarContainer}>
                            <AppDatePicker
                                value={activeDateField === "fechaInicio" ? fechaInicio : fechaFinal}
                                minimumDate={activeDateField === "fechaFinal" ? fechaInicio : undefined}
                                onChangeDate={changeDate}
                            />
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.slate950 },
    content: { paddingBottom: 80 },
    header: {
        paddingHorizontal: spacing[4],
        paddingTop: spacing[3],
        paddingBottom: spacing[2],
    },
    brand: { flexDirection: "row", alignItems: "center", gap: spacing[2] },
    logoBox: {
        width: 36,
        height: 36,
        borderRadius: radius.lg,
        backgroundColor: colors.white,
        alignItems: "center",
        justifyContent: "center",
    },
    brandName: {
        fontSize: fontSize.base,
        fontWeight: fontWeight.extrabold,
        color: colors.white,
        letterSpacing: letterSpacing.tight,
    },
    hero: {
        position: "relative",
        marginHorizontal: spacing[4],
        marginTop: spacing[2],
        borderRadius: radius["2xl"],
        overflow: "hidden",
        minHeight: 520,
    },
    heroImg: { ...StyleSheet.absoluteFillObject },
    heroOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(2,6,23,0.55)",
    },
    heroContent: { padding: spacing[4], gap: spacing[3] },
    locationPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        alignSelf: "flex-start",
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[1],
        borderRadius: radius.full,
        backgroundColor: "rgba(14,165,233,0.15)",
        borderWidth: 1,
        borderColor: "rgba(56,189,248,0.3)",
    },
    locationText: {
        color: colors.sky300,
        fontSize: fontSize.xs,
        fontWeight: fontWeight.medium,
    },
    heroTitle: {
        fontSize: fontSize["3xl"],
        fontWeight: fontWeight.extrabold,
        color: colors.white,
        lineHeight: 34,
        letterSpacing: letterSpacing.tight,
    },
    heroSubtitle: {
        fontSize: fontSize.sm,
        color: colors.slate300,
        lineHeight: 20,
    },
    bookingBox: {
        backgroundColor: colors.white,
        borderRadius: radius.xl,
        padding: spacing[4],
        gap: spacing[3],
        ...shadows.xl,
    },
    bookingRow: { flexDirection: "row", gap: spacing[3] },
    bookingField: { flex: 1, gap: 6 },
    bookingLabel: {
        fontSize: 11,
        fontWeight: fontWeight.bold,
        color: colors.mutedForeground,
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    bookingInput: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: colors.secondary,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2] + 2,
    },
    bookingValue: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.medium,
        color: colors.foreground,
    },
    bookingBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing[2],
        backgroundColor: colors.slate900,
        borderRadius: radius.lg,
        paddingVertical: spacing[3],
        ...shadows.md,
    },
    bookingBtnText: {
        color: colors.white,
        fontSize: fontSize.sm,
        fontWeight: fontWeight.semibold,
    },
    valueProps: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2] },
    valuePill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: spacing[2] + 2,
        paddingVertical: spacing[1] + 2,
        borderRadius: radius.md,
        backgroundColor: "rgba(15,23,42,0.8)",
        borderWidth: 1,
        borderColor: colors.white10,
    },
    valueText: { color: colors.slate300, fontSize: fontSize.xs },
    benefitsCard: {
        marginHorizontal: spacing[4],
        marginTop: spacing[6],
        backgroundColor: colors.white,
        borderRadius: radius.cardLarge,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing[4],
        ...shadows.lg,
    },
    eyebrowDark: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
        color: colors.sky700,
        textTransform: "uppercase",
        letterSpacing: letterSpacing.wider,
        fontFamily: "monospace",
    },
    benefitsTitle: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.extrabold,
        color: colors.slate900,
        marginTop: spacing[1],
        letterSpacing: letterSpacing.tight,
    },
    benefitsList: { marginTop: spacing[3], gap: spacing[2] + 2 },
    benefitRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: spacing[3] + 2,
        backgroundColor: colors.secondary,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing[2] + 2,
    },
    benefitIcon: {
        width: 40,
        height: 40,
        borderRadius: radius.lg,
        backgroundColor: colors.slate900,
        alignItems: "center",
        justifyContent: "center",
    },
    benefitText: { flex: 1 },
    benefitTitle: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.bold,
        color: colors.foreground,
        marginBottom: 2,
    },
    benefitDesc: {
        fontSize: fontSize.xs,
        color: colors.mutedForeground,
        lineHeight: 16,
    },
    section: {
        paddingHorizontal: spacing[4],
        paddingTop: spacing[6],
        gap: spacing[4],
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
    },
    eyebrow: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
        color: colors.sky400,
        textTransform: "uppercase",
        letterSpacing: letterSpacing.eyebrow,
    },
    sectionTitle: {
        fontSize: fontSize["2xl"],
        fontWeight: fontWeight.extrabold,
        color: colors.white,
        marginTop: spacing[1],
    },
    seeAll: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[1] - 4,
    },
    seeAllText: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.semibold,
        color: colors.sky400,
    },
    list: { gap: spacing[5] },
    stepsSection: {
        paddingHorizontal: spacing[4],
        paddingTop: spacing[10],
        paddingBottom: spacing[4],
        gap: spacing[6],
    },
    eyebrowLight: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
        color: colors.sky400,
        textTransform: "uppercase",
        letterSpacing: letterSpacing.eyebrow,
        fontFamily: "monospace",
        textAlign: "center",
    },
    stepsTitle: {
        fontSize: fontSize["2xl"],
        fontWeight: fontWeight.extrabold,
        color: colors.white,
        textAlign: "center",
        marginTop: spacing[1],
        letterSpacing: letterSpacing.tight,
    },
    stepsList: { gap: spacing[3] },
    stepRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[4] + 4,
        backgroundColor: "rgba(15,23,42,0.5)",
        borderWidth: 1,
        borderColor: colors.white10,
        borderRadius: radius["3xl"],
        padding: spacing[5],
        overflow: "hidden",
    },
    stepNumber: {
        fontSize: 40,
        fontWeight: fontWeight.black,
        color: "rgba(255,255,255,0.15)",
        fontFamily: "monospace",
        letterSpacing: letterSpacing.tight,
    },
    stepText: { flex: 1 },
    stepTitle: {
        fontSize: fontSize.base,
        fontWeight: fontWeight.bold,
        color: colors.white,
        marginBottom: 4,
    },
    stepDesc: {
        fontSize: fontSize.xs,
        color: colors.slate300,
        lineHeight: 16,
    },
    ctaWrap: {
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[8],
    },
    ctaCard: {
        backgroundColor: colors.sky700,
        borderRadius: radius["3xl"],
        padding: spacing[6],
        alignItems: "center",
        overflow: "hidden",
        ...shadows.xl,
    },
    ctaGlow: {
        position: "absolute",
        right: -32,
        bottom: -32,
        width: 144,
        height: 144,
        borderRadius: 72,
        backgroundColor: "rgba(255,255,255,0.1)",
    },
    ctaTitle: {
        fontSize: fontSize["2xl"],
        fontWeight: fontWeight.extrabold,
        color: colors.white,
        textAlign: "center",
        marginBottom: spacing[2],
        letterSpacing: letterSpacing.tight,
    },
    ctaDesc: {
        fontSize: fontSize.xs,
        color: colors.sky300,
        textAlign: "center",
        lineHeight: 18,
        maxWidth: 280,
        marginBottom: spacing[5],
    },
    ctaBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[2],
        backgroundColor: colors.white,
        paddingHorizontal: spacing[6],
        paddingVertical: spacing[3],
        borderRadius: radius.xl,
        ...shadows.lg,
    },
    ctaBtnText: {
        color: colors.sky800,
        fontSize: fontSize.sm,
        fontWeight: fontWeight.bold,
    },
    footer: {
        paddingHorizontal: spacing[4],
        paddingTop: spacing[6],
        paddingBottom: spacing[4],
        borderTopWidth: 1,
        borderTopColor: colors.white10,
        gap: spacing[4],
    },
    footerBrand: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[2],
    },
    footerLogo: {
        width: 28,
        height: 28,
        borderRadius: radius.md,
        backgroundColor: colors.white,
        alignItems: "center",
        justifyContent: "center",
    },
    footerBrandName: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.extrabold,
        color: colors.white,
    },
    footerDesc: {
        fontSize: fontSize.xs,
        color: colors.slate300,
        lineHeight: 18,
    },
    footerContacts: { gap: spacing[2] },
    footerContact: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[2],
    },
    footerContactText: {
        fontSize: fontSize.xs,
        color: colors.slate300,
    },
    footerSocial: {
        flexDirection: "row",
        gap: spacing[3],
    },
    socialBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: colors.slate900,
        borderWidth: 1,
        borderColor: colors.white10,
        alignItems: "center",
        justifyContent: "center",
    },
    footerCopy: {
        fontSize: 11,
        color: colors.mutedForeground,
        textAlign: "center",
        paddingTop: spacing[4],
        borderTopWidth: 1,
        borderTopColor: colors.white10,
    },
    contentModal: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.6)",
        padding: spacing[4],
    },
    modalCard: {
        width: "100%",
        maxWidth: 420,
        backgroundColor: colors.card,
        borderRadius: radius["3xl"],
        padding: spacing[5],
        gap: spacing[4],
        ...shadows.xl,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: spacing[3],
    },
    modalSubtitle: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
        color: colors.sky700,
        letterSpacing: letterSpacing.wider,
    },
    modalTitle: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.foreground,
        marginTop: 2,
    },
    modalDescription: {
        fontSize: fontSize.xs,
        color: colors.mutedForeground,
        marginTop: 2,
    },
    closeButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.secondary,
    },
    calendarContainer: {
        width: "100%",
    },
});