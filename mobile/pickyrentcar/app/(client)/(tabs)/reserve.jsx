import { useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { router, useLocalSearchParams } from "expo-router";
import { theme } from "../../../constants/Theme";
import useAuth from "../../../context/AuthContext";
import AppButton from "../../../components/ui/AppButton";
import AppTextInput from "../../../components/ui/AppTextInput";
import ModalConfirmBooking from "../../../components/ui/ModalConfirmBooking";
import ModalBookingCompleted from "../../../components/ui/ModalBookingCompleted";
import {
  useCreateBooking,
  useVehicleDetail,
} from "../../../features/vehicle/hook/useBooking";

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

const addDays = (fecha, cantidad) => {
  const d = new Date(fecha);
  d.setDate(d.getDate() + cantidad);
  return d;
};

const formatDate = (fecha) =>
  fecha.toLocaleDateString("es-DO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const formatApiDate = (fecha) => {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  const d = String(fecha.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const calculateDays = (inicio, fin) => {
  const a = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
  const b = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate());
  return Math.max(1, Math.round((b - a) / 86400000));
};

const formatMoney = (valor) =>
  `RD$${Number(valor || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

export default function Reserve() {
  const parametros = useLocalSearchParams();
  const paramId = Array.isArray(parametros.id)
    ? parametros.id[0]
    : parametros.id;

  const { user: usuario } = useAuth();
  const { data: vehiculoApi } = useVehicleDetail(paramId);
  const { mutate: crearReserva, isPending: cargando } = useCreateBooking();

  const data =
    vehiculoApi?.vehiculo || vehiculoApi?.data || vehiculoApi || parametros;
  const vehiculo = {
    id: data.id || paramId || "",
    nombre:
      data.nombre ||
      `${data.brand || ""} ${data.model || ""}`.trim() ||
      "Vehículo",
    categoria: data.category || "Sedán",
    anio: data.year || "",
    placa: data.plate || "",
    precioDia: Number(data.dailyPrice || 0),
    disponible: (data.status || "available") === "available",
  };

  const hoy = new Date();
  const [fechaInicio, setFechaInicio] = useState(hoy);
  const [fechaFin, setFechaFin] = useState(addDays(hoy, 1));
  const [selectorActivo, setSelectorActivo] = useState(null);

  const [nombreCliente, setNombreCliente] = useState(usuario?.nombre || "");
  const [telefonoCliente, setTelefonoCliente] = useState(
    usuario?.telefono || "",
  );
  const [notas, setNotas] = useState("");
  const [error, setError] = useState("");
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [reservaConfirmada, setReservaConfirmada] = useState(null);

  const dias = calculateDays(fechaInicio, fechaFin);
  const precioTotal = dias * vehiculo.precioDia;
  const textoDias = `${dias} ${dias === 1 ? "día" : "días"}`;
  const textoVehiculo = vehiculo.placa
    ? `${vehiculo.nombre} (${vehiculo.placa})`
    : vehiculo.nombre;
  const textoFechas = `${formatDate(fechaInicio)} – ${formatDate(fechaFin)} (${textoDias})`;
  const estadoColor = vehiculo.disponible
    ? status.disponible
    : status.cancelada;

  const alternarSelector = (tipo) => {
    setSelectorActivo((actual) => (actual === tipo ? null : tipo));
  };

  const manejarCambioFecha = (evento, fechaElegida) => {
    const tipo = selectorActivo;
    if (Platform.OS === "android") setSelectorActivo(null);
    if (evento.type === "dismissed" || !fechaElegida) return;

    if (tipo === "inicio") {
      setFechaInicio(fechaElegida);
      if (fechaElegida >= fechaFin) setFechaFin(addDays(fechaElegida, 1));
    } else if (tipo === "fin") {
      setFechaFin(fechaElegida);
    }
  };

  const abrirConfirmacion = () => {
    if (!vehiculo.id) return setError("Selecciona un vehículo primero.");
    if (!nombreCliente.trim() || !telefonoCliente.trim()) {
      return setError("Completa tu nombre y teléfono.");
    }

    setError("");
    setMostrarConfirmacion(true);
  };

  const manejarConfirmar = () => {
    if (!vehiculo.id) {
      setMostrarConfirmacion(false);
      setError("No se encontró el ID del vehículo.");
      return;
    }

    crearReserva(
      {
        vehiculoId: vehiculo.id,
        fechaInicio: formatApiDate(fechaInicio),
        fechaFin: formatApiDate(fechaFin),
        notas: notas.trim() || null,
      },
      {
        onSuccess: (respuesta) => {
          const reserva = respuesta?.reserva || respuesta;
          setMostrarConfirmacion(false);
          setTimeout(() => {
            setReservaConfirmada({
              numero: reserva?.numero || "PKR-0001",
              estado: reserva?.status || "pendiente",
            });
          }, 300);
        },
        onError: (err) => {
          setMostrarConfirmacion(false);
          setError(err?.message || "No se pudo registrar la reserva.");
        },
      },
    );
  };

  const volverAtras = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.navigate("/(client)/(tabs)/home");
    }
  };

  return (
    <SafeAreaView style={s.contenedor} edges={["top", "left", "right"]}>
      <View style={s.cabecera}>
        <TouchableOpacity style={s.botonVolver} onPress={volverAtras}>
          <MaterialIcons name="arrow-back" size={20} color={colors.slate900} />
          <Text style={s.textoVolver}>Volver</Text>
        </TouchableOpacity>
        <View style={s.etiquetaCabecera}>
          <Text style={s.textoEtiquetaCabecera}>Reservar</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={s.contenido}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.tarjeta}>
          <View style={s.filaSeparada}>
            <View style={s.filaMeta}>
              <Text style={s.categoria}>
                {vehiculo.categoria}
                {vehiculo.anio ? ` · ${vehiculo.anio}` : ""}
              </Text>
              {!!vehiculo.placa && (
                <View style={s.etiquetaPlaca}>
                  <Text style={s.textoPlaca}>{vehiculo.placa}</Text>
                </View>
              )}
            </View>

            <View
              style={[
                s.etiquetaEstado,
                {
                  backgroundColor: estadoColor.bg,
                  borderColor: estadoColor.border,
                },
              ]}
            >
              <View
                style={[s.puntoEstado, { backgroundColor: estadoColor.dot }]}
              />
              <Text style={[s.textoEstado, { color: estadoColor.text }]}>
                {vehiculo.disponible ? "Disponible" : "No disponible"}
              </Text>
            </View>
          </View>

          <View style={s.filaSeparada}>
            <Text style={s.nombreVehiculo} numberOfLines={1}>
              {vehiculo.nombre}
            </Text>
            <View style={s.bloquePrecio}>
              <Text style={s.valorPrecio}>
                {formatMoney(vehiculo.precioDia)}
              </Text>
              <Text style={s.unidadPrecio}>/ día</Text>
            </View>
          </View>
        </View>

        <View style={s.tarjeta}>
          <View style={s.encabezadoTarjeta}>
            <Text style={s.tituloTarjeta}>Fechas</Text>
            <Text style={s.subtituloTarjeta}>Elige recogida y devolución</Text>
          </View>

          <View style={s.bookingRow}>
            <View style={s.bookingField}>
              <Text style={s.bookingLabel}>RECOGIDA</Text>
              <TouchableOpacity
                style={[
                  s.bookingInput,
                  selectorActivo === "inicio" && s.bookingInputActive,
                ]}
                onPress={() => alternarSelector("inicio")}
              >
                <Text style={s.bookingValue} numberOfLines={1}>
                  {formatDate(fechaInicio)}
                </Text>
                <MaterialIcons
                  name={
                    selectorActivo === "inicio" ? "expand-less" : "expand-more"
                  }
                  size={16}
                  color={colors.mutedForeground}
                />
              </TouchableOpacity>
            </View>

            <View style={s.bookingField}>
              <Text style={s.bookingLabel}>DEVOLUCIÓN</Text>
              <TouchableOpacity
                style={[
                  s.bookingInput,
                  selectorActivo === "fin" && s.bookingInputActive,
                ]}
                onPress={() => alternarSelector("fin")}
              >
                <Text style={s.bookingValue} numberOfLines={1}>
                  {formatDate(fechaFin)}
                </Text>
                <MaterialIcons
                  name={
                    selectorActivo === "fin" ? "expand-less" : "expand-more"
                  }
                  size={16}
                  color={colors.mutedForeground}
                />
              </TouchableOpacity>
            </View>
          </View>

          {selectorActivo && (
            <View style={s.contenedorCalendario}>
              <DateTimePicker
                value={selectorActivo === "inicio" ? fechaInicio : fechaFin}
                mode="date"
                display={Platform.OS === "ios" ? "inline" : "default"}
                themeVariant="light"
                accentColor={colors.slate900}
                locale="es-DO"
                minimumDate={
                  selectorActivo === "inicio" ? hoy : addDays(fechaInicio, 1)
                }
                onChange={manejarCambioFecha}
              />
              {Platform.OS === "ios" && (
                <TouchableOpacity
                  style={s.botonListo}
                  onPress={() => setSelectorActivo(null)}
                >
                  <Text style={s.textoBotonListo}>Listo</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={s.filaResumen}>
            <View style={s.resumenIzquierda}>
              <MaterialIcons
                name="check-circle"
                size={18}
                color={status.disponible.text}
              />
              <Text style={s.resumenDias}>{textoDias}</Text>
            </View>
            <Text style={s.resumenTotal}>{formatMoney(precioTotal)}</Text>
          </View>
        </View>

        <View style={s.tarjeta}>
          <View style={s.encabezadoTarjeta}>
            <Text style={s.tituloTarjeta}>Tus datos</Text>
            <Text style={s.subtituloTarjeta}>
              Información de contacto para la entrega
            </Text>
          </View>

          <AppTextInput
            label="Nombre completo *"
            leftIcon="person"
            value={nombreCliente}
            onChangeText={setNombreCliente}
            placeholder="Tu nombre"
          />

          <AppTextInput
            label="Teléfono *"
            leftIcon="call"
            value={telefonoCliente}
            onChangeText={setTelefonoCliente}
            keyboardType="phone-pad"
            placeholder="809-000-0000"
          />

          <AppTextInput
            label="Notas (opcional)"
            leftIcon="description"
            value={notas}
            onChangeText={setNotas}
            placeholder="Punto de entrega o algún detalle..."
          />

          {!!error && <Text style={s.textoError}>{error}</Text>}
        </View>
      </ScrollView>

      <SafeAreaView edges={["bottom"]} style={s.barraInferior}>
        <View>
          <Text style={s.etiquetaInferior}>Total ({textoDias})</Text>
          <Text style={s.totalInferior}>{formatMoney(precioTotal)}</Text>
        </View>

        <AppButton
          title="Confirmar reserva"
          onAction={abrirConfirmacion}
          isLoading={cargando}
          disabled={!vehiculo.disponible}
          style={s.botonConfirmar}
        />
      </SafeAreaView>

      <ModalConfirmBooking
        visible={mostrarConfirmacion}
        vehiculo={textoVehiculo}
        fechas={textoFechas}
        total={formatMoney(precioTotal)}
        cargando={cargando}
        onCancelar={() => setMostrarConfirmacion(false)}
        onConfirmar={manejarConfirmar}
      />

      <ModalBookingCompleted
        visible={!!reservaConfirmada}
        codigo={reservaConfirmada?.numero}
        estado={reservaConfirmada?.estado || "pendiente"}
        vehiculo={textoVehiculo}
        fechas={textoFechas}
        total={formatMoney(precioTotal)}
        onIrInicio={() => {
          setReservaConfirmada(null);
          router.navigate("/(client)/(tabs)/home");
        }}
        onVerReservas={() => {
          setReservaConfirmada(null);
          router.navigate("/(client)/(tabs)/booking");
        }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: colors.sidebar },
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
  etiquetaCabecera: {
    backgroundColor: colors.secondary,
    paddingHorizontal: spacing[3],
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  textoEtiquetaCabecera: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.mutedForeground,
  },
  contenido: {
    padding: spacing[4],
    gap: spacing[4],
    paddingBottom: spacing[8],
  },
  tarjeta: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing[4],
    gap: spacing[4],
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  filaSeparada: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[2],
  },
  filaMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    flexShrink: 1,
  },
  categoria: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: letterSpacing.wide,
  },
  etiquetaPlaca: {
    backgroundColor: colors.secondary,
    paddingHorizontal: spacing[2] + 2,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  textoPlaca: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.slate900,
  },
  etiquetaEstado: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: spacing[3],
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  puntoEstado: { width: 6, height: 6, borderRadius: 3 },
  textoEstado: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  nombreVehiculo: {
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  bloquePrecio: { flexDirection: "row", alignItems: "baseline", gap: 4 },
  valorPrecio: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  unidadPrecio: { fontSize: fontSize.xs, color: colors.mutedForeground },
  encabezadoTarjeta: { gap: 4 },
  tituloTarjeta: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  subtituloTarjeta: { fontSize: fontSize.xs, color: colors.mutedForeground },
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
  bookingInputActive: {
    borderColor: colors.slate900,
    backgroundColor: colors.white,
  },
  bookingValue: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.foreground,
  },
  contenedorCalendario: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[2],
    overflow: "hidden",
  },
  botonListo: {
    alignSelf: "flex-end",
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[4],
    backgroundColor: colors.slate900,
    borderRadius: radius.lg,
    marginTop: spacing[1],
  },
  textoBotonListo: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.white,
  },
  filaResumen: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.secondary,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  resumenIzquierda: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },
  resumenDias: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: status.disponible.text,
  },
  resumenTotal: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  textoError: {
    fontSize: fontSize.xs,
    color: colors.destructive,
    fontWeight: fontWeight.medium,
  },
  barraInferior: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  etiquetaInferior: { fontSize: fontSize.xs, color: colors.mutedForeground },
  totalInferior: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  botonConfirmar: { width: "auto", flex: 1 },
});
