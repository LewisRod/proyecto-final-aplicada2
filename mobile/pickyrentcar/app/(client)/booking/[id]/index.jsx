import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { theme } from "../../../../constants/Theme";
import AppButton from "../../../../components/ui/AppButton";
import { useBookingDetail } from "../../../../features/vehicle/hook/useBooking";
import { cancelMyReservation } from "../../../../services/api";

const {
  colors,
  status,
  spacing,
  fontSize,
  fontWeight,
  letterSpacing,
  radius,
  shadows,
} = theme;

// Estados de la reserva 
const ESTADOS = {
  pendiente: {
    etiqueta: "Pendiente",
    colores: status.pendiente,
    alerta: {
      icono: "schedule",
      titulo: "Solicitud pendiente de validación",
      mensaje:
        "Recibimos tu solicitud. El equipo de PickyRentCar validará la disponibilidad y coordinará la entrega contigo antes de confirmarla.",
    },
  },
  pendientePago: {
    etiqueta: "Pendiente de pago",
    colores: status.pendientePago,
    alerta: {
      icono: "payments",
      titulo: "Pago pendiente",
      mensaje: "Completa el pago para confirmar tu reserva.",
    },
  },
  activa: {
    etiqueta: "Activa",
    colores: status.activa,
    alerta: {
      icono: "check-circle",
      titulo: "Reserva confirmada",
      mensaje: "Tu reserva está activa. Te contactaremos para la entrega.",
    },
  },
  finalizada: {
    etiqueta: "Finalizada",
    colores: status.finalizada,
    alerta: null,
  },
  cancelada: {
    etiqueta: "Cancelada",
    colores: status.cancelada,
    alerta: null,
  },
};

// Pago ya reportado que el admin todavía no confirma ni rechaza.
const ESTADO_PAGO_EN_REVISION = {
  ...ESTADOS.pendientePago,
  etiqueta: "Pago en revisión",
  alerta: {
    icono: "hourglass-top",
    titulo: "Pago en revisión",
    mensaje: "Recibimos tu pago. El equipo de PickyRentCar lo revisará y confirmará tu reserva.",
  },
};

// Valores del backend 
const ALIAS_ESTADO = {
  pending: "pendiente",
  pendiente: "pendiente",
  pending_payment: "pendientePago",
  pendiente_pago: "pendientePago",
  active: "activa",
  activa: "activa",
  confirmed: "activa",
  confirmada: "activa",
  completed: "finalizada",
  finalizada: "finalizada",
  cancelled: "cancelada",
  canceled: "cancelada",
  cancelada: "cancelada",
};

const parseDate = (valor) => {
  if (!valor) return null;
  const fecha = new Date(
    typeof valor === "string" && valor.length === 10
      ? `${valor}T00:00:00`
      : valor,
  );
  return Number.isNaN(fecha.getTime()) ? null : fecha;
};

const capitalizar = (texto) =>
  texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;

const formatDate = (valor) => {
  const fecha = parseDate(valor);
  if (!fecha) return "—";
  return capitalizar(
    fecha.toLocaleDateString("es-DO", {
      timeZone: "UTC",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
  );
};

const formatDateTime = (valor) => {
  const fecha = parseDate(valor);
  if (!fecha) return "—";
  return fecha.toLocaleString("es-DO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatMoney = (valor) =>
  `RD$${Number(valor || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const calculateDays = (inicio, fin) => {
  const a = parseDate(inicio);
  const b = parseDate(fin);
  if (!a || !b) return 0;
  return Math.max(1, Math.round((b - a) / 86400000));
};

function Dato({ icono, etiqueta, valor }) {
  return (
    <View style={s.dato}>
      <View style={s.datoEtiquetaFila}>
        <MaterialIcons name={icono} size={14} color={colors.mutedForeground} />
        <Text style={s.datoEtiqueta}>{etiqueta}</Text>
      </View>
      <Text style={s.datoValor} numberOfLines={1}>
        {valor}
      </Text>
    </View>
  );
}

export default function ReservationDetail() {
    const parametros = useLocalSearchParams();
    const paramId = Array.isArray(parametros.id)
        ? parametros.id[0]
        : parametros.id;

    const { data: reservaApi, isLoading: cargando, refetch } = useBookingDetail(paramId);
    const queryClient = useQueryClient();
    const [cancelando, setCancelando] = useState(false);

    // Al volver a esta pantalla (p. ej. después de pagar) se pide de nuevo:
    // el admin pudo confirmar o rechazar el pago mientras tanto.
    useFocusEffect(
        useCallback(() => {
            refetch();
        }, [refetch]),
    );

    const limpiar = (valor) =>
        String(valor ?? "")
        .replace("#", "")
        .trim()
        .toLowerCase();

    const reservaData = Array.isArray(reservaApi)
        ? reservaApi.find(
            (r) =>
            limpiar(r.id) === limpiar(paramId) ||
            limpiar(r.numero) === limpiar(paramId),
        )
        : reservaApi?.reserva || reservaApi?.data || reservaApi;

    const vehiculoData = reservaData?.vehiculo || {};

    const volverAtras = () => {
        if (router.canGoBack()) {
        router.back();
        } else {
        router.navigate("/(client)/(tabs)/booking");
        }
    };

    const Cabecera = ({ etiquetaEstado }) => (
        <View style={s.cabecera}>
        <TouchableOpacity style={s.botonVolver} onPress={volverAtras}>
            <MaterialIcons name="arrow-back" size={20} color={colors.slate900} />
            <Text style={s.textoVolver}>Volver a mis reservas</Text>
        </TouchableOpacity>
        {etiquetaEstado}
        </View>
    );

    if (cargando) {
        return (
        <SafeAreaView
            style={[s.contenedor, s.centrado]}
            edges={["top", "left", "right"]}
        >
            <ActivityIndicator size="large" color={colors.primary} />
        </SafeAreaView>
        );
    }

    if (!reservaData || !reservaData.id) {
        return (
        <SafeAreaView style={s.contenedor} edges={["top", "left", "right"]}>
            <Cabecera />
            <View style={s.centrado}>
            <MaterialIcons
                name="search-off"
                size={40}
                color={colors.mutedForeground}
            />
            <Text style={s.vacioTitulo}>No encontramos esta reserva</Text>
            <Text style={s.vacioTexto}>
                Verifica el enlace o vuelve a tus reservas.
            </Text>
            </View>
        </SafeAreaView>
        );
    }

    // Reserva
    const claveEstado = String(reservaData.status || reservaData.estado || "")
        .toLowerCase()
        .replace(/\s+/g, "_");
    const estadoBase = ESTADOS[ALIAS_ESTADO[claveEstado]] || ESTADOS.pendiente;
    // Pagos del más reciente al más antiguo: si el último está pendiente,
    // el cliente ya lo reportó y solo falta que el admin lo revise.
    const ultimoPago = Array.isArray(reservaData.pagos) ? reservaData.pagos[0] : null;
    const porPagar = estadoBase === ESTADOS.pendientePago;
    const pagoEnRevision = porPagar && ultimoPago?.estado === "pendiente";
    const estado = pagoEnRevision ? ESTADO_PAGO_EN_REVISION : estadoBase;
    // Hasta que el pago esté confirmado no se ofrece reservar otro vehículo.
    const procesoAbierto = estadoBase === ESTADOS.pendiente || porPagar;
    // El API deja cancelar antes de confirmar el pago; con un pago en
    // revisión se espera la respuesta del admin.
    const puedeCancelar = procesoAbierto && !pagoEnRevision;

    const cancelarReserva = () => {
        Alert.alert(
            "Cancelar reserva",
            "Se liberan las fechas del vehículo. Esta acción no se puede deshacer.",
            [
                { text: "Volver", style: "cancel" },
                {
                    text: "Cancelar reserva",
                    style: "destructive",
                    onPress: async () => {
                        setCancelando(true);
                        try {
                            await cancelMyReservation(reservaData.id);
                            ["bookings", ["booking", paramId], "vehicles"].forEach((clave) =>
                                queryClient.invalidateQueries({ queryKey: Array.isArray(clave) ? clave : [clave] }),
                            );
                            await refetch();
                        } catch (e) {
                            Alert.alert("No se pudo cancelar", e?.message || "Inténtalo de nuevo.");
                        } finally {
                            setCancelando(false);
                        }
                    },
                },
            ],
        );
    };

    const fechaInicio = reservaData.startDate || reservaData.fechaInicio;
    const fechaFin = reservaData.endDate || reservaData.fechaFin;
    const dias = reservaData.days || calculateDays(fechaInicio, fechaFin);

    const reserva = {
        numero:
        reservaData.numero ||
        reservaData.codigo ||
        `PKR-${String(reservaData.id).padStart(4, "0")}`,
        creada: formatDateTime(reservaData.createdAt || reservaData.fechaCreacion),
        recogida: formatDate(fechaInicio),
        devolucion: formatDate(fechaFin),
        duracion: dias > 0 ? `${dias} ${dias === 1 ? "día" : "días"}` : "—",
        lugar: reservaData.location || reservaData.lugar || "Por coordinar",
        tarifa: formatMoney(reservaData.dailyPrice ?? reservaData.tarifaDiaria),
        total: formatMoney(reservaData.totalPrice ?? reservaData.total),
    };

    // Vehículo
    const imagen = vehiculoData.imageUrls?.[0];

    const vehiculo = {
        nombre:
        vehiculoData.nombre ||
        `${vehiculoData.brand || ""} ${vehiculoData.model || ""}`.trim() ||
        "Vehículo",
        imagen: imagen ? { uri: imagen } : null,
        etiquetas: [
        vehiculoData.year,
        vehiculoData.category,
        vehiculoData.transmission,
        vehiculoData.fuelType,
        ]
        .filter(Boolean)
        .map(String),
    };
    console.log("imagen", imagen);

    console.log("vehiculodata", vehiculoData);

    const etiquetaEstado = (
        <View
        style={[
            s.etiquetaEstado,
            {
            backgroundColor: estado.colores.bg,
            borderColor: estado.colores.border,
            },
        ]}
        >
        <View style={[s.puntoEstado, { backgroundColor: estado.colores.dot }]} />
        <Text style={[s.textoEstado, { color: estado.colores.text }]}>
            {estado.etiqueta}
        </Text>
        </View>
    );

    return (
        <SafeAreaView style={s.contenedor} edges={["top", "left", "right"]}>
        <Cabecera etiquetaEstado={etiquetaEstado} />

        <ScrollView
            contentContainerStyle={s.contenido}
            showsVerticalScrollIndicator={false}
        >
            <View style={s.encabezadoPagina}>
            <Text style={s.codigo}>{reserva.numero}</Text>
            <Text style={s.titulo}>Detalle de tu reserva</Text>
            <Text style={s.subtitulo}>Registrada el {reserva.creada}</Text>
            </View>

            {estado.alerta && (
            <View
                style={[
                s.alerta,
                {
                    backgroundColor: estado.colores.bg,
                    borderColor: estado.colores.border,
                },
                ]}
            >
                <MaterialIcons
                name={estado.alerta.icono}
                size={20}
                color={estado.colores.text}
                style={s.alertaIcono}
                />
                <View style={s.alertaCuerpo}>
                <Text style={[s.alertaTitulo, { color: estado.colores.text }]}>
                    {estado.alerta.titulo}
                </Text>
                <Text style={[s.alertaTexto, { color: estado.colores.text }]}>
                    {estado.alerta.mensaje}
                </Text>
                </View>
            </View>
            )}

            <View style={s.tarjetaVehiculo}>
            <View style={s.contenedorImagen}>
                {vehiculo.imagen ? (
                <Image
                    source={vehiculo.imagen}
                    style={s.imagenVehiculo}
                    resizeMode="contain"
                />
                ) : (
                <MaterialIcons
                    name="directions-car"
                    size={64}
                    color={colors.mutedForeground}
                />
                )}
            </View>

            <View style={s.infoVehiculo}>
                <Text style={s.etiquetaSeccion}>VEHÍCULO</Text>
                <Text style={s.nombreVehiculo}>{vehiculo.nombre}</Text>

                <View style={s.filaChips}>
                {vehiculo.etiquetas.map((etiqueta) => (
                    <View key={etiqueta} style={s.chip}>
                    <Text style={s.textoChip}>{etiqueta}</Text>
                    </View>
                ))}
                </View>
            </View>
            </View>

            <View style={s.tarjeta}>
            <Text style={s.tituloTarjeta}>Datos de la renta</Text>

            <View style={s.grilla}>
                <Dato icono="event" etiqueta="RECOGIDA" valor={reserva.recogida} />
                <Dato
                icono="event-available"
                etiqueta="DEVOLUCIÓN"
                valor={reserva.devolucion}
                />
                <Dato icono="schedule" etiqueta="DURACIÓN" valor={reserva.duracion} />
                <Dato icono="place" etiqueta="LUGAR" valor={reserva.lugar} />
            </View>
            </View>

            <View style={s.tarjeta}>
            <Text style={s.tituloTarjeta}>Resumen de precio</Text>

            <View style={s.lineaPrecio}>
                <Text style={s.lineaEtiqueta}>
                Tarifa diaria ({reserva.duracion})
                </Text>
                <Text style={s.lineaValor}>
                {reserva.tarifa} × {dias || 1}
                </Text>
            </View>

            <View style={s.divisor} />

            <View style={s.lineaPrecio}>
                <Text style={s.totalEtiqueta}>
                {claveEstado === "finalizada" ? "Total" : "Total estimado"}
                </Text>
                <Text style={s.totalValor}>{reserva.total}</Text>
            </View>

            {porPagar && !pagoEnRevision && (
                <AppButton
                    title="Reportar pago"
                    onAction={() => router.push(`/(client)/payment/${reservaData.id}`)}
                />
            )}

            {!procesoAbierto && (
                <AppButton
                    title="Reservar otro vehículo"
                    onAction={() => router.navigate("/(client)/(tabs)/vehicle")}
                />
            )}

            {puedeCancelar && (
                <TouchableOpacity
                    style={s.botonCancelar}
                    activeOpacity={0.7}
                    onPress={cancelarReserva}
                    disabled={cancelando}
                >
                    {cancelando ? (
                        <ActivityIndicator color={status.cancelada.text} />
                    ) : (
                        <Text style={s.textoCancelar}>Cancelar reserva</Text>
                    )}
                </TouchableOpacity>
            )}
            </View>
        </ScrollView>
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
  botonCancelar: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
  },
  textoCancelar: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: status.cancelada.text,
  },
  contenedor: { flex: 1, backgroundColor: colors.sidebar },
  centrado: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    paddingHorizontal: spacing[6],
  },
  vacioTitulo: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
    textAlign: "center",
  },
  vacioTexto: {
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
    textAlign: "center",
  },

  // Cabecera
  cabecera: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.white,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  botonVolver: { flexDirection: "row", alignItems: "center", gap: 6 },
  textoVolver: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.slate900,
  },
  etiquetaEstado: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: spacing[3],
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  puntoEstado: { width: 6, height: 6, borderRadius: 3 },
  textoEstado: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },

  // Contenido
  contenido: {
    padding: spacing[4],
    gap: spacing[4],
    paddingBottom: spacing[8],
  },
  encabezadoPagina: { gap: 4 },
  codigo: {
    fontFamily: theme.fontFamily.mono,
    fontSize: fontSize.xs,
    color: colors.mutedForeground,
    letterSpacing: letterSpacing.wide,
  },
  titulo: {
    fontSize: fontSize["3xl"],
    fontWeight: fontWeight.extrabold,
    color: colors.foreground,
    lineHeight: 36,
    letterSpacing: letterSpacing.tight,
  },
  subtitulo: { fontSize: fontSize.sm, color: colors.mutedForeground },

  // Alerta
  alerta: {
    flexDirection: "row",
    gap: spacing[3],
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  alertaIcono: { marginTop: 1 },
  alertaCuerpo: { flex: 1, gap: 4 },
  alertaTitulo: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  alertaTexto: {
    fontSize: fontSize.sm,
    lineHeight: theme.lineHeight.tight,
  },

  // Tarjetas
  tarjeta: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing[4],
    gap: spacing[4],
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  tarjetaVehiculo: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    ...shadows.sm,
  },
  contenedorImagen: {
    height: 170,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  imagenVehiculo: { width: "100%", height: "100%" },
  infoVehiculo: { padding: spacing[4], gap: spacing[2] },
  etiquetaSeccion: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  nombreVehiculo: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.extrabold,
    color: colors.slate900,
    letterSpacing: letterSpacing.tight,
  },
  filaChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[2],
    marginTop: 4,
  },
  chip: {
    backgroundColor: colors.secondary,
    paddingHorizontal: spacing[3],
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  textoChip: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.slate900,
  },

  // Datos de la renta
  tituloTarjeta: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  grilla: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2] },
  dato: {
    width: "48.5%",
    backgroundColor: colors.secondary,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    gap: 4,
  },
  datoEtiquetaFila: { flexDirection: "row", alignItems: "center", gap: 6 },
  datoEtiqueta: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  datoValor: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },

  // Resumen de precio
  lineaPrecio: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
  },
  lineaEtiqueta: {
    flexShrink: 1,
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
  },
  lineaValor: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.slate900,
  },
  divisor: { height: 1, backgroundColor: colors.border },
  totalEtiqueta: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  totalValor: {
    flexShrink: 1,
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.extrabold,
    color: colors.slate900,
  },
});