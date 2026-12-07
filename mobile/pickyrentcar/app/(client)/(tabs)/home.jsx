import { SafeAreaView } from "react-native-safe-area-context";
import {
    Image,
    Linking,
    Modal,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useMemo, useState } from "react";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRouter } from "expo-router";
import useAuth from "../../../context/AuthContext";
import useVehicle from "../../../features/vehicle/hook/useVehicle.jsx";
import { useMyBookings } from "../../../features/vehicle/hook/useBooking";
import { theme } from "../../../constants/Theme";
import AppDatePicker from "../../../components/ui/AppDatePicker.jsx";

const { colors, status, spacing, fontSize, fontWeight, letterSpacing, radius, shadows } = theme;

const WHATSAPP = "https://wa.me/18093937191";
const TELEFONO = "tel:8492291027";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// Reservas que siguen abiertas, en orden de urgencia para el cliente.
const PRIORIDAD = ["pendiente_pago", "activa", "confirmada", "pendiente"];

const ESTADO_RESERVA = {
    pendiente_pago: { etiqueta: "Pendiente de pago", colores: status.pendientePago },
    en_revision: { etiqueta: "Pago en revisión", colores: status.pendientePago },
    pendiente: { etiqueta: "Esperando aprobación", colores: status.pendiente },
    confirmada: { etiqueta: "Confirmada", colores: status.activa },
    activa: { etiqueta: "En curso", colores: status.activa },
};

// "2026-12-18" o ISO -> Date local (sin corrimiento de zona).
const aFecha = (valor) => {
    if (!valor) return null;
    const texto = String(valor).slice(0, 10);
    const [anio, mes, dia] = texto.split("-").map(Number);
    if (!anio || !mes || !dia) return null;
    return new Date(anio, mes - 1, dia);
};

const fechaCorta = (valor) => {
    const fecha = aFecha(valor);
    return fecha ? `${fecha.getDate()} ${MESES[fecha.getMonth()]}` : "—";
};

const hoyISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const precio = (valor) =>
    `RD$ ${Math.round(Number(valor) || 0)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

const nombreVehiculo = (v) =>
    v?.nombre || [v?.brand, v?.model].filter(Boolean).join(" ") || "Vehículo";

const primerNombre = (user) => {
    const nombre = (user?.nombre || user?.name || "").trim();
    return nombre ? nombre.split(/\s+/)[0] : "";
};

const iniciales = (user) => {
    const base = (user?.nombre || user?.email || "U").trim();
    return base
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase();
};

/** Horas que faltan para el plazo de pago (null si no aplica). */
const horasRestantes = (limite) => {
    if (!limite) return null;
    const ms = new Date(limite).getTime() - Date.now();
    return ms > 0 ? Math.ceil(ms / 3_600_000) : 0;
};

export default function Home() {
    const router = useRouter();
    const { user } = useAuth();
    const { vehicles, isLoadingVehicles } = useVehicle(null, {});
    const { data: reservas = [], refetch, isRefetching } = useMyBookings();

    const [fechaInicio, setFechaInicio] = useState("");
    const [fechaFinal, setFechaFinal] = useState("");
    const [campoFecha, setCampoFecha] = useState(null);

    const reservaAbierta = useMemo(() => {
        const abiertas = reservas.filter((r) => PRIORIDAD.includes(r.status));
        abiertas.sort((a, b) => PRIORIDAD.indexOf(a.status) - PRIORIDAD.indexOf(b.status));
        return abiertas[0] ?? null;
    }, [reservas]);

    const disponibles = useMemo(
        () => vehicles.filter((v) => (v.status ?? "available") === "available").slice(0, 8),
        [vehicles],
    );

    const cambiarFecha = (fecha) => {
        if (campoFecha === "inicio") {
            setFechaInicio(fecha);
            if (fechaFinal && fecha > fechaFinal) setFechaFinal("");
        } else {
            if (fechaInicio && fecha < fechaInicio) return;
            setFechaFinal(fecha);
        }
        setCampoFecha(null);
    };

    const buscar = () =>
        router.push({
            pathname: "/(client)/(tabs)/vehicle",
            params: { fechaInicio, fechaFinal },
        });

    const nombre = primerNombre(user);

    return (
        <SafeAreaView style={s.pantalla} edges={["top", "left", "right"]}>
            <ScrollView
                contentContainerStyle={s.contenido}
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
            >
                <View style={s.cabecera}>
                    <View style={s.saludo}>
                        <Text style={s.saludoTitulo} numberOfLines={1}>
                            {nombre ? `Hola, ${nombre}` : "Hola"}
                        </Text>
                        <Text style={s.saludoTexto}>¿Qué vas a manejar esta vez?</Text>
                    </View>
                    <TouchableOpacity
                        style={s.avatar}
                        activeOpacity={0.8}
                        onPress={() => router.navigate("/(client)/(tabs)/profile")}
                        accessibilityLabel="Ir a mi perfil"
                    >
                        {user?.avatarUrl ? (
                            <Image source={{ uri: user.avatarUrl }} style={s.avatarImg} />
                        ) : (
                            <Text style={s.avatarTexto}>{iniciales(user)}</Text>
                        )}
                    </TouchableOpacity>
                </View>

                {reservaAbierta && (
                    <ReservaEnCurso
                        reserva={reservaAbierta}
                        onVer={() => router.push(`/(client)/booking/${reservaAbierta.id}`)}
                        onPagar={() => router.push(`/(client)/payment/${reservaAbierta.id}`)}
                    />
                )}

                <View style={s.buscador}>
                    <Text style={s.buscadorTitulo}>Buscar por fechas</Text>
                    <View style={s.fechas}>
                        <CampoFecha
                            icono="flight-takeoff"
                            etiqueta="Recogida"
                            valor={fechaInicio}
                            onPress={() => setCampoFecha("inicio")}
                        />
                        <View style={s.fechasDivisor} />
                        <CampoFecha
                            icono="flight-land"
                            etiqueta="Devolución"
                            valor={fechaFinal}
                            onPress={() => setCampoFecha("final")}
                        />
                    </View>
                    <TouchableOpacity style={s.botonBuscar} activeOpacity={0.85} onPress={buscar}>
                        <MaterialIcons name="search" size={18} color={colors.white} />
                        <Text style={s.botonBuscarTexto}>
                            {fechaInicio && fechaFinal ? "Ver disponibles en esas fechas" : "Ver todos los vehículos"}
                        </Text>
                    </TouchableOpacity>
                </View>

                <View style={s.seccion}>
                    <View style={s.seccionCabecera}>
                        <Text style={s.seccionTitulo}>Disponibles ahora</Text>
                        <TouchableOpacity onPress={buscar} hitSlop={8}>
                            <Text style={s.verTodos}>Ver todos</Text>
                        </TouchableOpacity>
                    </View>

                    {isLoadingVehicles ? (
                        <View style={s.fila}>
                            {[0, 1].map((i) => (
                                <View key={i} style={[s.mini, s.miniCargando]} />
                            ))}
                        </View>
                    ) : disponibles.length === 0 ? (
                        <Text style={s.vacio}>No hay vehículos disponibles en este momento.</Text>
                    ) : (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={s.fila}
                            decelerationRate="fast"
                            snapToInterval={MINI_ANCHO + spacing[3]}
                        >
                            {disponibles.map((v) => (
                                <VehiculoMini
                                    key={v.id}
                                    vehiculo={v}
                                    onPress={() => router.push(`/(client)/vehicle/${v.id}`)}
                                />
                            ))}
                        </ScrollView>
                    )}
                </View>

                <View style={s.ayuda}>
                    <View style={s.ayudaTexto}>
                        <Text style={s.ayudaTitulo}>¿Necesitas ayuda?</Text>
                        <Text style={s.ayudaDesc}>Comunícate con nosotros por WhatsApp o llamada.</Text>
                    </View>
                    <TouchableOpacity
                        style={s.ayudaBoton}
                        activeOpacity={0.8}
                        onPress={() => Linking.openURL(WHATSAPP)}
                        accessibilityLabel="Escribir por WhatsApp"
                    >
                        <MaterialIcons name="chat" size={20} color={status.activa.text} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={s.ayudaBoton}
                        activeOpacity={0.8}
                        onPress={() => Linking.openURL(TELEFONO)}
                        accessibilityLabel="Llamar"
                    >
                        <MaterialIcons name="call" size={20} color={colors.sidebarPrimary} />
                    </TouchableOpacity>
                </View>
            </ScrollView>

            <Modal
                visible={campoFecha !== null}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setCampoFecha(null)}
            >
                <Pressable style={s.modalFondo} onPress={() => setCampoFecha(null)}>
                    <Pressable style={s.modalHoja} onPress={() => {}}>
                        <View style={s.modalCabecera}>
                            <Text style={s.modalTitulo}>
                                {campoFecha === "inicio" ? "Fecha de recogida" : "Fecha de devolución"}
                            </Text>
                            <TouchableOpacity onPress={() => setCampoFecha(null)} hitSlop={8}>
                                <MaterialIcons name="close" size={22} color={colors.mutedForeground} />
                            </TouchableOpacity>
                        </View>
                        <AppDatePicker
                            value={(campoFecha === "inicio" ? fechaInicio : fechaFinal) || fechaInicio || hoyISO()}
                            minimumDate={campoFecha === "final" && fechaInicio ? fechaInicio : hoyISO()}
                            onChangeDate={cambiarFecha}
                        />
                    </Pressable>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );
}

function CampoFecha({ icono, etiqueta, valor, onPress }) {
    return (
        <TouchableOpacity style={s.campo} activeOpacity={0.7} onPress={onPress}>
            <MaterialIcons name={icono} size={18} color={colors.mutedForeground} />
            <View style={s.campoCuerpo}>
                <Text style={s.campoEtiqueta}>{etiqueta}</Text>
                <Text style={[s.campoValor, !valor && s.campoVacio]}>
                    {valor ? fechaCorta(valor) : "Elegir"}
                </Text>
            </View>
        </TouchableOpacity>
    );
}

function ReservaEnCurso({ reserva, onVer, onPagar }) {
    const ultimoPago = Array.isArray(reserva.pagos) ? reserva.pagos[0] : null;
    const enRevision = reserva.status === "pendiente_pago" && ultimoPago?.estado === "pendiente";
    const porPagar = reserva.status === "pendiente_pago" && !enRevision;
    const estado = ESTADO_RESERVA[enRevision ? "en_revision" : reserva.status];
    const horas = porPagar ? horasRestantes(reserva.paymentDueAt) : null;
    const vehiculo = reserva.vehiculo ?? {};
    const foto = vehiculo.imageUrls?.[0];

    return (
        <TouchableOpacity style={s.reserva} activeOpacity={0.9} onPress={onVer}>
            <View style={s.reservaArriba}>
                <View style={[s.chip, { backgroundColor: estado.colores.bg }]}>
                    <View style={[s.chipPunto, { backgroundColor: estado.colores.dot }]} />
                    <Text style={[s.chipTexto, { color: estado.colores.text }]}>{estado.etiqueta}</Text>
                </View>
                <Text style={s.reservaNumero}>{reserva.numero}</Text>
            </View>

            <View style={s.reservaCuerpo}>
                {foto ? (
                    <Image source={{ uri: foto }} style={s.reservaFoto} resizeMode="cover" />
                ) : (
                    <View style={[s.reservaFoto, s.sinFoto]}>
                        <MaterialIcons name="directions-car" size={24} color={colors.slate300} />
                    </View>
                )}
                <View style={s.reservaInfo}>
                    <Text style={s.reservaVehiculo} numberOfLines={1}>
                        {nombreVehiculo(vehiculo)}
                    </Text>
                    <Text style={s.reservaFechas}>
                        {fechaCorta(reserva.startDate)} → {fechaCorta(reserva.endDate)}
                    </Text>
                    <Text style={s.reservaTotal}>{precio(reserva.totalPrice)}</Text>
                </View>
            </View>

            {porPagar ? (
                <TouchableOpacity style={s.reservaAccion} activeOpacity={0.85} onPress={onPagar}>
                    <Text style={s.reservaAccionTexto}>Reportar pago</Text>
                    {horas !== null && (
                        <Text style={s.reservaPlazo}>
                            {horas > 0 ? `Quedan ${horas} h` : "Plazo vencido"}
                        </Text>
                    )}
                </TouchableOpacity>
            ) : (
                <View style={s.reservaPie}>
                    <Text style={s.reservaPieTexto}>
                        {enRevision
                            ? "Estamos revisando tu pago."
                            : reserva.status === "pendiente"
                              ? "Te avisamos cuando la aprobemos."
                              : "Ver detalle de la reserva"}
                    </Text>
                    <MaterialIcons name="chevron-right" size={20} color={colors.slate300} />
                </View>
            )}
        </TouchableOpacity>
    );
}

const MINI_ANCHO = 212;

function VehiculoMini({ vehiculo, onPress }) {
    const foto = vehiculo.imageUrls?.[0];
    const detalle = [vehiculo.category, vehiculo.transmission].filter(Boolean).join(" · ");

    return (
        <TouchableOpacity style={s.mini} activeOpacity={0.85} onPress={onPress}>
            {foto ? (
                <Image source={{ uri: foto }} style={s.miniFoto} resizeMode="cover" />
            ) : (
                <View style={[s.miniFoto, s.sinFoto]}>
                    <MaterialIcons name="directions-car" size={28} color={colors.slate300} />
                </View>
            )}
            <View style={s.miniCuerpo}>
                <Text style={s.miniNombre} numberOfLines={1}>
                    {nombreVehiculo(vehiculo)}
                </Text>
                {detalle ? (
                    <Text style={s.miniDetalle} numberOfLines={1}>
                        {detalle}
                    </Text>
                ) : null}
                <Text style={s.miniPrecio}>
                    {precio(vehiculo.dailyPrice)}
                    <Text style={s.miniPorDia}> / día</Text>
                </Text>
            </View>
        </TouchableOpacity>
    );
}

const s = StyleSheet.create({
    pantalla: { flex: 1, backgroundColor: colors.sidebar },
    contenido: { paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[10], gap: spacing[6] },

    cabecera: { flexDirection: "row", alignItems: "center", gap: spacing[3] },
    saludo: { flex: 1, gap: 2 },
    saludoTitulo: {
        fontSize: fontSize["2xl"],
        fontWeight: fontWeight.bold,
        color: colors.foreground,
        letterSpacing: letterSpacing.tight,
    },
    saludoTexto: { fontSize: fontSize.sm, color: colors.mutedForeground },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: radius.full,
        backgroundColor: colors.primary,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    avatarImg: { width: 44, height: 44 },
    avatarTexto: { color: colors.white, fontSize: fontSize.sm, fontWeight: fontWeight.bold },

    // Reserva en curso: la tarjeta oscura es lo primero que se mira.
    reserva: {
        backgroundColor: colors.slate900,
        borderRadius: radius["2xl"],
        padding: spacing[4],
        gap: spacing[4],
        ...shadows.md,
    },
    reservaArriba: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: spacing[2] + 2,
        paddingVertical: 4,
        borderRadius: radius.full,
    },
    chipPunto: { width: 6, height: 6, borderRadius: 3 },
    chipTexto: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
    reservaNumero: { fontSize: fontSize.xs, color: colors.slate300, fontVariant: ["tabular-nums"] },
    reservaCuerpo: { flexDirection: "row", gap: spacing[3], alignItems: "center" },
    reservaFoto: { width: 76, height: 56, borderRadius: radius.lg, backgroundColor: colors.slate800 },
    reservaInfo: { flex: 1, gap: 2 },
    reservaVehiculo: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.white },
    reservaFechas: { fontSize: fontSize.sm, color: colors.slate300 },
    reservaTotal: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.semibold,
        color: colors.white,
        fontVariant: ["tabular-nums"],
    },
    reservaAccion: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: colors.white,
        borderRadius: radius.xl,
        paddingHorizontal: spacing[4],
        minHeight: 46,
    },
    reservaAccionTexto: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.slate900 },
    reservaPlazo: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold, color: status.pendientePago.text },
    reservaPie: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.slate800,
        paddingTop: spacing[3],
    },
    reservaPieTexto: { fontSize: fontSize.sm, color: colors.slate300 },

    // Buscador por fechas.
    buscador: {
        backgroundColor: colors.card,
        borderRadius: radius["2xl"],
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing[4],
        gap: spacing[3],
    },
    buscadorTitulo: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.foreground },
    fechas: {
        flexDirection: "row",
        alignItems: "stretch",
        backgroundColor: colors.muted,
        borderRadius: radius.xl,
    },
    fechasDivisor: { width: 1, backgroundColor: colors.border, marginVertical: spacing[2] },
    campo: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing[2], padding: spacing[3] },
    campoCuerpo: { gap: 1 },
    campoEtiqueta: { fontSize: fontSize.xs, color: colors.mutedForeground },
    campoValor: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.foreground },
    campoVacio: { color: colors.mutedForeground, fontWeight: fontWeight.medium },
    botonBuscar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing[2],
        backgroundColor: colors.sidebarPrimary,
        borderRadius: radius.xl,
        minHeight: 48,
    },
    botonBuscarTexto: { color: colors.white, fontSize: fontSize.sm, fontWeight: fontWeight.bold },

    // Vehículos disponibles.
    seccion: { gap: spacing[3] },
    seccionCabecera: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
    seccionTitulo: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.foreground },
    verTodos: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.sidebarPrimary },
    fila: { flexDirection: "row", gap: spacing[3], paddingRight: spacing[4] },
    mini: {
        width: MINI_ANCHO,
        backgroundColor: colors.card,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: "hidden",
    },
    miniCargando: { height: 196, backgroundColor: colors.muted, borderColor: colors.muted },
    miniFoto: { width: "100%", height: 120, backgroundColor: colors.muted },
    sinFoto: { alignItems: "center", justifyContent: "center" },
    miniCuerpo: { padding: spacing[3], gap: 2 },
    miniNombre: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.foreground },
    miniDetalle: { fontSize: fontSize.xs, color: colors.mutedForeground },
    miniPrecio: {
        marginTop: spacing[1],
        fontSize: fontSize.base,
        fontWeight: fontWeight.bold,
        color: colors.foreground,
        fontVariant: ["tabular-nums"],
    },
    miniPorDia: { fontSize: fontSize.xs, fontWeight: fontWeight.normal, color: colors.mutedForeground },
    vacio: { fontSize: fontSize.sm, color: colors.mutedForeground },

    // Ayuda.
    ayuda: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[2],
        backgroundColor: colors.card,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing[3],
        paddingLeft: spacing[4],
    },
    ayudaTexto: { flex: 1, gap: 2 },
    ayudaTitulo: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.foreground },
    ayudaDesc: { fontSize: fontSize.xs, color: colors.mutedForeground },
    ayudaBoton: {
        width: 44,
        height: 44,
        borderRadius: radius.full,
        backgroundColor: colors.muted,
        alignItems: "center",
        justifyContent: "center",
    },

    // Selector de fecha (hoja inferior).
    modalFondo: { flex: 1, backgroundColor: colors.overlayDrawer, justifyContent: "flex-end" },
    modalHoja: {
        backgroundColor: colors.background,
        borderTopLeftRadius: radius["3xl"],
        borderTopRightRadius: radius["3xl"],
        padding: spacing[5],
        paddingBottom: spacing[8],
        gap: spacing[3],
    },
    modalCabecera: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    modalTitulo: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.foreground },
});
