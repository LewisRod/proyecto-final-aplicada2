import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { router } from "expo-router";
import { theme } from "../../../constants/Theme";
import AppButton from "../../../components/ui/AppButton";
import { useMyPayments } from "../../../features/payment/hook/usePayment";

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

const ESTADOS_PAGO = {
  pendiente: { etiqueta: "En revisión", colores: status.pendiente },
  completado: { etiqueta: "Confirmado", colores: status.activa },
  fallido: { etiqueta: "Rechazado", colores: status.cancelada },
  reembolsado: { etiqueta: "Reembolsado", colores: status.finalizada },
};

const formatDateTime = (valor) => {
  if (!valor) return "—";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "—";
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

function Resumen({ children, valor }) {
  return (
    <View style={s.resumen}>
      <Text style={s.resumenEtiqueta}>{children}</Text>
      <Text style={s.resumenValor}>{valor}</Text>
    </View>
  );
}

function Dato({ icono, children, valor, completo = false }) {
  return (
    <View style={[s.dato, completo && s.datoCompleto]}>
      <View style={s.datoEtiquetaFila}>
        <MaterialIcons name={icono} size={14} color={colors.mutedForeground} />
        <Text style={s.datoEtiqueta}>{children}</Text>
      </View>
      <Text style={s.datoValor} numberOfLines={1}>
        {valor}
      </Text>
    </View>
  );
}

function TarjetaPago({ pago }) {
  const estado = ESTADOS_PAGO[pago.estado] || ESTADOS_PAGO.pendiente;
  const reservaData = pago.reserva || {};
  const vehiculoData = reservaData.vehiculo || {};

  const nombreVehiculo =
    vehiculoData.nombre ||
    `${vehiculoData.brand || ""} ${vehiculoData.model || ""}`.trim() ||
    "Vehículo";

  const puedeReintentar =
    pago.estado === "fallido" && reservaData.status === "pendiente_pago";

  return (
    <View style={s.tarjeta}>
      <View style={s.filaCodigo}>
        <Text style={s.codigo}>{reservaData.numero || ""}</Text>
        <View
          style={[
            s.etiquetaEstado,
            {
              backgroundColor: estado.colores.bg,
              borderColor: estado.colores.border,
            },
          ]}
        >
          <View
            style={[s.puntoEstado, { backgroundColor: estado.colores.dot }]}
          />
          <Text style={[s.textoEstado, { color: estado.colores.text }]}>
            {estado.etiqueta}
          </Text>
        </View>
      </View>

      <Text style={s.nombreVehiculo}>{nombreVehiculo}</Text>

      <View style={s.grilla}>
        <Dato icono="account-balance-wallet" valor={pago.metodoPago}>
          MÉTODO
        </Dato>
        <Dato icono="event" valor={formatDateTime(pago.createdAt)}>
          ENVIADO
        </Dato>
        {!!pago.referencia && (
          <Dato icono="confirmation-number" valor={pago.referencia} completo>
            REFERENCIA
          </Dato>
        )}
      </View>

      {pago.estado === "fallido" && !!pago.motivoRechazo && (
        <View
          style={[
            s.alerta,
            {
              backgroundColor: status.cancelada.bg,
              borderColor: status.cancelada.border,
            },
          ]}
        >
          <MaterialIcons
            name="error-outline"
            size={18}
            color={status.cancelada.text}
          />
          <Text style={[s.alertaTexto, { color: status.cancelada.text }]}>
            {pago.motivoRechazo}
          </Text>
        </View>
      )}

      <View style={s.pie}>
        <View style={s.bloqueTotal}>
          <Text style={s.totalEtiqueta}>MONTO DEL PAGO</Text>
          <Text style={s.totalValor}>{formatMoney(pago.monto)}</Text>
        </View>

        <TouchableOpacity
          style={s.botonDetalle}
          activeOpacity={0.7}
          onPress={() => router.push(`/(client)/booking/${pago.reservationId}`)}
        >
          <Text style={s.textoBotonDetalle}>Ver reserva</Text>
          <MaterialIcons
            name="arrow-forward"
            size={16}
            color={colors.slate900}
          />
        </TouchableOpacity>
      </View>

      {puedeReintentar && (
        <AppButton
          title="Reportar pago de nuevo"
          onAction={() => router.push(`/(client)/payment/${pago.reservationId}`)}
        />
      )}
    </View>
  );
}

export default function Pagos() {
  const {
    data: pagos = [],
    isLoading: cargando,
    isRefetching: actualizando,
    error,
    refetch,
  } = useMyPayments();

  const resumen = {
    totales: pagos.length,
    enRevision: pagos.filter((p) => p.estado === "pendiente").length,
    confirmados: pagos.filter((p) => p.estado === "completado").length,
  };

  const volverAtras = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.navigate("/(client)/(tabs)/profile");
    }
  };

  return (
    <SafeAreaView style={s.contenedor} edges={["top", "left", "right"]}>
      <View style={s.cabecera}>
        <TouchableOpacity style={s.botonVolver} onPress={volverAtras}>
          <MaterialIcons name="arrow-back" size={20} color={colors.slate900} />
          <Text style={s.textoVolver}>Volver</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={s.contenido}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={actualizando} onRefresh={refetch} />
        }
      >
        <View style={s.encabezadoPagina}>
          <Text style={s.etiquetaCuenta}>Tu cuenta</Text>
          <Text style={s.titulo}>Mis pagos</Text>
          <Text style={s.subtitulo}>
            Consulta el estado de los pagos que has reportado para tus reservas
            en PickyRentCar.
          </Text>
        </View>

        <View style={s.filaResumen}>
          <Resumen valor={resumen.totales}>Pagos totales</Resumen>
          <Resumen valor={resumen.enRevision}>En revisión</Resumen>
          <Resumen valor={resumen.confirmados}>Confirmados</Resumen>
        </View>

        {cargando ? (
          <View style={s.centrado}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : error ? (
          <View style={s.centrado}>
            <MaterialIcons
              name="error-outline"
              size={40}
              color={colors.mutedForeground}
            />
            <Text style={s.vacioTitulo}>No pudimos cargar tus pagos</Text>
            <Text style={s.vacioTexto}>{error.message}</Text>
            <AppButton
              title="Reintentar"
              onAction={refetch}
              style={s.botonVacio}
            />
          </View>
        ) : pagos.length === 0 ? (
          <View style={s.centrado}>
            <MaterialIcons
              name="receipt-long"
              size={40}
              color={colors.mutedForeground}
            />
            <Text style={s.vacioTitulo}>Aún no has reportado pagos</Text>
            <Text style={s.vacioTexto}>
              Cuando el equipo acepte una reserva, podrás reportar tu pago desde
              el detalle de la reserva.
            </Text>
            <AppButton
              title="Ir a mis reservas"
              onAction={() => router.navigate("/(client)/(tabs)/booking")}
              style={s.botonVacio}
            />
          </View>
        ) : (
          pagos.map((pago) => <TarjetaPago key={pago.id} pago={pago} />)
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: colors.sidebar },
  cabecera: {
    flexDirection: "row",
    alignItems: "center",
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
  contenido: {
    padding: spacing[4],
    gap: spacing[4],
    paddingBottom: spacing[8],
  },
  centrado: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    paddingVertical: spacing[10],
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
  botonVacio: { marginTop: spacing[2] },

  encabezadoPagina: { gap: 4 },
  etiquetaCuenta: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.mutedForeground,
  },
  titulo: {
    fontSize: fontSize["3xl"],
    fontWeight: fontWeight.extrabold,
    color: colors.foreground,
    lineHeight: 36,
    letterSpacing: letterSpacing.tight,
  },
  subtitulo: {
    fontSize: fontSize.sm,
    lineHeight: theme.lineHeight.tight,
    color: colors.mutedForeground,
  },

  filaResumen: { flexDirection: "row", gap: spacing[2] },
  resumen: {
    flex: 1,
    minHeight: 92,
    justifyContent: "space-between",
    backgroundColor: colors.card,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[3],
    ...shadows.sm,
  },
  resumenEtiqueta: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.mutedForeground,
  },
  resumenValor: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },

  tarjeta: {
    backgroundColor: colors.card,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[4],
    gap: spacing[3],
    ...shadows.sm,
  },
  filaCodigo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[2],
  },
  codigo: {
    flexShrink: 1,
    fontFamily: theme.fontFamily.mono,
    fontSize: fontSize.xs,
    color: colors.mutedForeground,
    letterSpacing: letterSpacing.wide,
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
  nombreVehiculo: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.extrabold,
    color: colors.slate900,
    letterSpacing: letterSpacing.tight,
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
  datoCompleto: { width: "100%" },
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

  alerta: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  alertaTexto: {
    flex: 1,
    fontSize: fontSize.sm,
    lineHeight: theme.lineHeight.tight,
  },

  pie: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[2],
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing[3],
  },
  bloqueTotal: { gap: 2, flexShrink: 1 },
  totalEtiqueta: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    color: colors.mutedForeground,
    letterSpacing: 0.5,
  },
  totalValor: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.extrabold,
    color: colors.slate900,
  },
  botonDetalle: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2] + 2,
  },
  textoBotonDetalle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.slate900,
  },
});