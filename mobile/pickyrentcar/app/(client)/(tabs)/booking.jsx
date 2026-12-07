import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useState } from "react";
import { router } from "expo-router";
import { theme } from "../../../constants/Theme";
import AppButton from "../../../components/ui/AppButton";
import { useMyBookings } from "../../../features/vehicle/hook/useBooking";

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

const ESTADOS = {
  pendiente: { etiqueta: "Pendiente", colores: status.pendiente },
  pendientePago: { etiqueta: "Pendiente de pago", colores: status.pendientePago },
  confirmada: { etiqueta: "Confirmada", colores: status.activa },
  activa: { etiqueta: "Activa", colores: status.activa },
  finalizada: { etiqueta: "Finalizada", colores: status.finalizada },
  cancelada: { etiqueta: "Cancelada", colores: status.cancelada },
};

const ALIAS_ESTADO = {
  pending: "pendiente",
  pendiente: "pendiente",
  pending_payment: "pendientePago",
  pendiente_pago: "pendientePago",
  confirmada: "confirmada",
  active: "activa",
  activa: "activa",
  completed: "finalizada",
  finalizada: "finalizada",
  cancelled: "cancelada",
  canceled: "cancelada",
  cancelada: "cancelada",
};

// Filtros de la lista (por estado de la reserva).
const FILTROS = [
  { clave: "todas", etiqueta: "Todas", estados: null },
  { clave: "pendientes", etiqueta: "Pendientes", estados: ["pendiente", "pendientePago"] },
  { clave: "activas", etiqueta: "Activas", estados: ["confirmada", "activa"] },
  { clave: "finalizadas", etiqueta: "Finalizadas", estados: ["finalizada"] },
  { clave: "canceladas", etiqueta: "Canceladas", estados: ["cancelada"] },
];

const MESES = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

const parseDate = (valor) => {
  if (!valor) return null;
  const fecha = new Date(
    typeof valor === "string" && valor.length === 10
      ? `${valor}T00:00:00Z`
      : valor,
  );
  return Number.isNaN(fecha.getTime()) ? null : fecha;
};

const formatDate = (valor) => {
  const fecha = parseDate(valor);
  if (!fecha) return "—";
  return `${fecha.getUTCDate()} ${MESES[fecha.getUTCMonth()]} de ${fecha.getUTCFullYear()}`;
};

const calculateDays = (inicio, fin) => {
  const a = parseDate(inicio);
  const b = parseDate(fin);
  if (!a || !b) return 0;
  return Math.max(1, Math.round((b - a) / 86400000));
};

const formatMoney = (valor) =>
  `RD$${Number(valor || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getClaveEstado = (reserva) =>
  ALIAS_ESTADO[
    String(reserva?.status || reserva?.estado || "")
      .toLowerCase()
      .replace(/\s+/g, "_")
  ] || "pendiente";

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

function TarjetaReserva({ reservaData }) {
  const estado = ESTADOS[getClaveEstado(reservaData)];
  const vehiculoData = reservaData.vehiculo || {};

  const fechaInicio = reservaData.startDate || reservaData.fechaInicio;
  const fechaFin = reservaData.endDate || reservaData.fechaFin;
  const dias = reservaData.days || calculateDays(fechaInicio, fechaFin);

  const reserva = {
    id: reservaData.id,
    numero: reservaData.numero || reservaData.codigo || "",
    periodo: `${formatDate(fechaInicio)} – ${formatDate(fechaFin)}`,
    duracion: dias > 0 ? `${dias} ${dias === 1 ? "día" : "días"}` : "—",
    lugar: reservaData.location || reservaData.lugar || "Por coordinar",
    total: formatMoney(reservaData.totalPrice ?? reservaData.total),
  };

  const imagen = vehiculoData.imageUrls?.[0];
  const vehiculo = {
    nombre:
      vehiculoData.nombre ||
      `${vehiculoData.brand || ""} ${vehiculoData.model || ""}`.trim() ||
      "Vehículo",
    imagen: imagen ? { uri: imagen } : null,
    detalle: [
      vehiculoData.category,
      vehiculoData.year,
      vehiculoData.transmission,
    ]
      .filter(Boolean)
      .join(" · "),
  };

  return (
    <View style={s.tarjeta}>
      <View style={s.contenedorImagen}>
        {vehiculo.imagen ? (
          <Image
            source={vehiculo.imagen}
            style={s.imagenVehiculo}
            resizeMode="cover"
          />
        ) : (
          <MaterialIcons
            name="directions-car"
            size={64}
            color={colors.mutedForeground}
          />
        )}
      </View>

      <View style={s.cuerpo}>
        <View style={s.filaCodigo}>
          <Text style={s.codigo}>{reserva.numero}</Text>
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

        <View style={s.bloqueNombre}>
          <Text style={s.nombreVehiculo}>{vehiculo.nombre}</Text>
          {!!vehiculo.detalle && (
            <Text style={s.detalleVehiculo}>{vehiculo.detalle}</Text>
          )}
        </View>

        <View style={s.grilla}>
          <Dato icono="event" valor={reserva.periodo} completo>
            PERIODO
          </Dato>
          <Dato icono="schedule" valor={reserva.duracion}>
            DURACIÓN
          </Dato>
          <Dato icono="place" valor={reserva.lugar}>
            LUGAR
          </Dato>
        </View>

        <View style={s.pie}>
          <View style={s.bloqueTotal}>
            <Text style={s.totalEtiqueta}>TOTAL DE LA RESERVA</Text>
            <Text style={s.totalValor}>{reserva.total}</Text>
          </View>

          <TouchableOpacity
            style={s.botonDetalle}
            activeOpacity={0.7}
            onPress={() => router.push(`/(client)/booking/${reserva.id}`)}
          >
            <Text style={s.textoBotonDetalle}>Ver detalles</Text>
            <MaterialIcons
              name="arrow-forward"
              size={16}
              color={colors.slate900}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

export default function Booking() {
  const {
    data: reservas = [],
    isLoading: cargando,
    isRefetching: actualizando,
    error,
    refetch,
  } = useMyBookings();

  const hoy = new Date();
  const hoyTexto = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;

  const resumen = {
    totales: reservas.length,
    proximas: reservas.filter((r) => {
      const clave = getClaveEstado(r);
      const fin = String(r.endDate || r.fechaFin || "").slice(0, 10);
      return clave !== "cancelada" && clave !== "finalizada" && fin >= hoyTexto;
    }).length,
    activas: reservas.filter((r) => {
      const clave = getClaveEstado(r);
      return clave === "activa" || clave === "confirmada";
    }).length,
  };

  const irAVehiculos = () => router.navigate("/(client)/(tabs)/vehicle");

  const [filtro, setFiltro] = useState("todas");
  const contar = (f) =>
    f.estados ? reservas.filter((r) => f.estados.includes(getClaveEstado(r))).length : reservas.length;
  const filtroActivo = FILTROS.find((f) => f.clave === filtro) ?? FILTROS[0];
  const visibles = filtroActivo.estados
    ? reservas.filter((r) => filtroActivo.estados.includes(getClaveEstado(r)))
    : reservas;

  return (
    <SafeAreaView style={s.contenedor} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={s.contenido}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={actualizando} onRefresh={refetch} />
        }
      >
        <View style={s.encabezadoPagina}>
          <Text style={s.etiquetaCuenta}>Tu cuenta</Text>
          <Text style={s.titulo}>Mis reservas</Text>
          <Text style={s.subtitulo}>
            Consulta tus próximas rentas, reservas activas y el historial de
            vehículos que has reservado con PickyRentCar.
          </Text>
        </View>

        <View style={s.filaResumen}>
          <Resumen valor={resumen.totales}>Reservas totales</Resumen>
          <Resumen valor={resumen.proximas}>Próximas</Resumen>
          <Resumen valor={resumen.activas}>Activas</Resumen>
        </View>

        {!cargando && !error && reservas.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.filtros}
          >
            {FILTROS.map((f) => {
              const activo = f.clave === filtro;
              return (
                <TouchableOpacity
                  key={f.clave}
                  style={[s.filtro, activo && s.filtroActivo]}
                  activeOpacity={0.8}
                  onPress={() => setFiltro(f.clave)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                >
                  <Text style={[s.filtroTexto, activo && s.filtroTextoActivo]}>
                    {f.etiqueta}
                  </Text>
                  <Text style={[s.filtroCuenta, activo && s.filtroTextoActivo]}>
                    {contar(f)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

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
            <Text style={s.vacioTitulo}>No pudimos cargar tus reservas</Text>
            <Text style={s.vacioTexto}>{error.message}</Text>
            <AppButton
              title="Reintentar"
              onAction={refetch}
              style={s.botonVacio}
            />
          </View>
        ) : reservas.length === 0 ? (
          <View style={s.centrado}>
            <MaterialIcons
              name="event-busy"
              size={40}
              color={colors.mutedForeground}
            />
            <Text style={s.vacioTitulo}>Aún no tienes reservas</Text>
            <Text style={s.vacioTexto}>
              Cuando reserves un vehículo, aparecerá aquí con su estado y los
              detalles de la renta.
            </Text>
            <AppButton
              title="Explorar vehículos"
              onAction={irAVehiculos}
              style={s.botonVacio}
            />
          </View>
        ) : visibles.length === 0 ? (
          <View style={s.centrado}>
            <MaterialIcons
              name="filter-list-off"
              size={40}
              color={colors.mutedForeground}
            />
            <Text style={s.vacioTitulo}>
              No tienes reservas {filtroActivo.etiqueta.toLowerCase()}
            </Text>
            <TouchableOpacity onPress={() => setFiltro("todas")} hitSlop={8}>
              <Text style={s.verTodas}>Ver todas</Text>
            </TouchableOpacity>
          </View>
        ) : (
          visibles.map((reserva) => (
            <TarjetaReserva key={reserva.id} reservaData={reserva} />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: colors.sidebar },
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
  verTodas: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.sidebarPrimary,
  },

  filtros: { gap: spacing[2], paddingRight: spacing[4] },
  filtro: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: spacing[3] + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  filtroActivo: { backgroundColor: colors.slate900, borderColor: colors.slate900 },
  filtroTexto: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.slate900,
  },
  filtroCuenta: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.mutedForeground,
    fontVariant: ["tabular-nums"],
  },
  filtroTextoActivo: { color: colors.white },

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
  cuerpo: { padding: spacing[4], gap: spacing[3] },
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
  bloqueNombre: { gap: 2 },
  nombreVehiculo: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.extrabold,
    color: colors.slate900,
    letterSpacing: letterSpacing.tight,
  },
  detalleVehiculo: {
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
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