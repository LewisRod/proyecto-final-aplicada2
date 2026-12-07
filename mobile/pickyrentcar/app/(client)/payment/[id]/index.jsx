import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as ImagePicker from "expo-image-picker";
import { SaveFormat, manipulateAsync } from "expo-image-manipulator";
import { router, useLocalSearchParams } from "expo-router";
import { theme } from "../../../../constants/Theme";
import AppButton from "../../../../components/ui/AppButton";
import AppTextInput from "../../../../components/ui/AppTextInput";
import { useBookingDetail } from "../../../../features/vehicle/hook/useBooking";
import { getPaymentDetails } from "../../../../services/api";
import {
  useMyPayments,
  useReportPayment,
} from "../../../../features/payment/hook/usePayment";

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

const MAX_REFERENCIA = 50;
const MAX_NOTAS = 200;
const MAX_ARCHIVO_MB = 5;
const ANCHO_MAX = 1600;
const TIPOS_PERMITIDOS = ["image/jpeg", "image/png", "image/webp"];

const SIN_PAGO = {
  pendiente: {
    titulo: "Aún no puedes pagar",
    mensaje:
      "El equipo de PickyRentCar debe aceptar tu solicitud antes de habilitar el pago. Te avisaremos cuando esté lista.",
  },
  confirmada: {
    titulo: "Esta reserva ya está pagada",
    mensaje: "Tu pago fue confirmado. No necesitas hacer nada más.",
  },
  activa: {
    titulo: "Esta reserva ya está pagada",
    mensaje: "Tu reserva está en curso. No necesitas hacer nada más.",
  },
  finalizada: {
    titulo: "Esta reserva ya finalizó",
    mensaje: "Ya no hay pagos pendientes para esta reserva.",
  },
  cancelada: {
    titulo: "Esta reserva fue cancelada",
    mensaje: "No se pueden reportar pagos sobre una reserva cancelada.",
  },
};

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

const formatSize = (bytes) =>
  bytes ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : "";

function Cabecera({ onVolver }) {
  return (
    <View style={s.cabecera}>
      <TouchableOpacity style={s.botonVolver} onPress={onVolver}>
        <MaterialIcons name="arrow-back" size={20} color={colors.slate900} />
        <Text style={s.textoVolver}>Volver</Text>
      </TouchableOpacity>
    </View>
  );
}

function Linea({ valor, children }) {
  return (
    <View style={s.lineaFila}>
      <Text style={s.lineaEtiqueta}>{children}</Text>
      <Text style={s.lineaValor} numberOfLines={1}>
        {valor}
      </Text>
    </View>
  );
}

function OpcionMetodo({ icono, activo, onPress, children }) {
  return (
    <TouchableOpacity
      style={[s.opcion, activo && s.opcionActiva]}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View style={s.opcionIcono}>
        <MaterialIcons name={icono} size={20} color={colors.slate900} />
      </View>
      <View style={s.opcionCuerpo}>{children}</View>
      <View style={[s.radio, activo && s.radioActivo]}>
        {activo && <View style={s.radioPunto} />}
      </View>
    </TouchableOpacity>
  );
}

function Resultado({ icono, colores, titulo, mensaje, lineas = [], children }) {
  return (
    <ScrollView
      contentContainerStyle={s.resultado}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          s.resultadoIcono,
          { backgroundColor: colores.bg, borderColor: colores.border },
        ]}
      >
        <MaterialIcons name={icono} size={32} color={colores.text} />
      </View>
      <Text style={s.resultadoTitulo}>{titulo}</Text>
      <Text style={s.resultadoMensaje}>{mensaje}</Text>

      {lineas.length > 0 && (
        <View style={s.resultadoCaja}>
          {lineas.map((linea) => (
            <Linea key={linea.etiqueta} valor={linea.valor}>
              {linea.etiqueta}
            </Linea>
          ))}
        </View>
      )}

      <View style={s.resultadoAcciones}>{children}</View>
    </ScrollView>
  );
}

// Cuenta del dueño del vehículo a la que el cliente transfiere.
function DatosBancarios({ reservationId }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["datos-pago", reservationId],
    queryFn: () => getPaymentDetails(reservationId),
    enabled: !!reservationId,
    retry: 0,
  });

  if (isLoading) {
    return (
      <View style={s.banco}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={s.banco}>
        <Text style={s.bancoAviso}>No pudimos cargar la cuenta para transferir.</Text>
        <TouchableOpacity onPress={() => refetch()} hitSlop={8}>
          <Text style={s.bancoReintentar}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }
  if (!data?.numeroCuenta) {
    return (
      <View style={s.banco}>
        <Text style={s.bancoAviso}>
          El dueño del vehículo aún no registró su cuenta. Escríbenos para coordinar el pago o elige efectivo.
        </Text>
      </View>
    );
  }

  return (
    <View style={s.banco}>
      <Text style={s.bancoTitulo}>Transfiere a esta cuenta</Text>
      <View style={s.bancoFila}>
        <Text style={s.bancoEtiqueta}>Banco</Text>
        <Text style={s.bancoValor}>{data.banco || "—"}</Text>
      </View>
      {!!data.tipoCuenta && (
        <View style={s.bancoFila}>
          <Text style={s.bancoEtiqueta}>Tipo</Text>
          <Text style={s.bancoValor}>{data.tipoCuenta}</Text>
        </View>
      )}
      <View style={s.bancoFila}>
        <Text style={s.bancoEtiqueta}>Cuenta</Text>
        {/* selectable: mantener presionado para copiar el número. */}
        <Text style={[s.bancoValor, s.bancoNumero]} selectable>
          {data.numeroCuenta}
        </Text>
      </View>
      {!!data.titularCuenta && (
        <View style={s.bancoFila}>
          <Text style={s.bancoEtiqueta}>Titular</Text>
          <Text style={s.bancoValor}>{data.titularCuenta}</Text>
        </View>
      )}
      <Text style={s.bancoAyuda}>Mantén presionado el número para copiarlo.</Text>
    </View>
  );
}

export default function ReportarPago() {
  const parametros = useLocalSearchParams();
  const paramId = Array.isArray(parametros.id)
    ? parametros.id[0]
    : parametros.id;

  const {
    data: reservaData,
    isLoading: cargandoReserva,
    error: errorReserva,
  } = useBookingDetail(paramId);
  const { data: pagos = [], isLoading: cargandoPagos } = useMyPayments();
  const { mutate: reportar, isPending: enviando } = useReportPayment();

  const [metodo, setMetodo] = useState("Transferencia");
  const [referencia, setReferencia] = useState("");
  const [notas, setNotas] = useState("");
  const [archivo, setArchivo] = useState(null);
  const [error, setError] = useState("");
  const [reportado, setReportado] = useState(null);

  const volverAtras = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.navigate("/(client)/(tabs)/booking");
    }
  };

  const verReserva = () => router.replace(`/(client)/booking/${paramId}`);
  const verReservas = () => router.navigate("/(client)/(tabs)/booking");

  const elegirMetodo = (nuevo) => {
    setMetodo(nuevo);
    setError("");
  };

  const elegirComprobante = async () => {
    setError("");
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (resultado.canceled) return;

    const imagen = resultado.assets[0];
    const tipo = imagen.mimeType || "image/jpeg";

    if (!TIPOS_PERMITIDOS.includes(tipo)) {
      setError("Usa una imagen JPG, PNG o WEBP.");
      return;
    }

    // Una foto o captura del teléfono puede pasar del límite del API (y el
    // servidor corta la subida). Se pasa a JPEG de 1600 px como máximo de
    // ancho: sigue legible y queda en unos cientos de KB.
    try {
      const acciones = imagen.width > ANCHO_MAX ? [{ resize: { width: ANCHO_MAX } }] : [];
      const reducida = await manipulateAsync(imagen.uri, acciones, {
        compress: 0.8,
        format: SaveFormat.JPEG,
      });
      setArchivo({ uri: reducida.uri, name: "comprobante.jpg", type: "image/jpeg" });
    } catch {
      setError("No se pudo usar la imagen. Prueba con otra.");
    }
  };

  const enviarPago = () => {
    setError("");

    if (metodo === "Transferencia" && !archivo) {
      setError("Adjunta el comprobante de la transferencia.");
      return;
    }

    const esTransferencia = metodo === "Transferencia";
    reportar(
      {
        reservationId: reservaData.id,
        metodoPago: metodo,
        referencia: esTransferencia ? referencia.trim() : undefined,
        notas: notas.trim(),
        archivo: esTransferencia ? archivo : null,
      },
      {
        onSuccess: () =>
          setReportado({
            metodo,
            referencia: esTransferencia ? referencia.trim() : "",
          }),
        onError: (e) => setError(e.message),
      },
    );
  };

  if (cargandoReserva || cargandoPagos) {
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
        <Cabecera onVolver={volverAtras} />
        <View style={s.centrado}>
          <MaterialIcons
            name="search-off"
            size={40}
            color={colors.mutedForeground}
          />
          <Text style={s.vacioTitulo}>No encontramos esta reserva</Text>
          <Text style={s.vacioTexto}>
            {errorReserva?.message || "Vuelve a tus reservas e inténtalo de nuevo."}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const claveEstado = String(reservaData.status || "").toLowerCase();
  const numero = reservaData.numero || "";
  const vehiculoData = reservaData.vehiculo || {};
  const nombreVehiculo =
    vehiculoData.nombre ||
    `${vehiculoData.brand || ""} ${vehiculoData.model || ""}`.trim() ||
    "Vehículo";
  const dias =
    reservaData.days ||
    calculateDays(reservaData.startDate, reservaData.endDate);
  const total = formatMoney(reservaData.totalPrice);

  const pagosReserva = pagos.filter((p) => p.reservationId === reservaData.id);
  const pagoPendiente = pagosReserva.find((p) => p.estado === "pendiente");
  const pagoRechazado = pagosReserva.find((p) => p.estado === "fallido");

  if (reportado) {
    const lineas = [
      { etiqueta: "Método", valor: reportado.metodo },
      { etiqueta: "Monto", valor: total },
    ];
    if (reportado.referencia) {
      lineas.push({ etiqueta: "Referencia", valor: reportado.referencia });
    }

    return (
      <SafeAreaView style={s.contenedor} edges={["top", "left", "right"]}>
        <Cabecera onVolver={verReserva} />
        <Resultado
          icono="check-circle"
          colores={status.disponible}
          titulo="Pago reportado"
          mensaje="Recibimos tu reporte. El equipo de PickyRentCar revisará el pago y confirmará tu reserva."
          lineas={lineas}
        >
          <AppButton title="Ver mi reserva" onAction={verReserva} />
          <AppButton
            title="Ir a mis reservas"
            isDark={false}
            onAction={verReservas}
          />
        </Resultado>
      </SafeAreaView>
    );
  }

  if (claveEstado !== "pendiente_pago") {
    const info = SIN_PAGO[claveEstado] || SIN_PAGO.pendiente;
    return (
      <SafeAreaView style={s.contenedor} edges={["top", "left", "right"]}>
        <Cabecera onVolver={volverAtras} />
        <Resultado
          icono="info-outline"
          colores={status.pendiente}
          titulo={info.titulo}
          mensaje={info.mensaje}
        >
          <AppButton title="Ver mi reserva" onAction={verReserva} />
        </Resultado>
      </SafeAreaView>
    );
  }

  if (pagoPendiente) {
    const lineas = [
      { etiqueta: "Método", valor: pagoPendiente.metodoPago },
      { etiqueta: "Monto", valor: formatMoney(pagoPendiente.monto) },
      { etiqueta: "Enviado", valor: formatDateTime(pagoPendiente.createdAt) },
    ];
    if (pagoPendiente.referencia) {
      lineas.push({ etiqueta: "Referencia", valor: pagoPendiente.referencia });
    }

    return (
      <SafeAreaView style={s.contenedor} edges={["top", "left", "right"]}>
        <Cabecera onVolver={volverAtras} />
        <Resultado
          icono="hourglass-top"
          colores={status.pendiente}
          titulo="Pago en revisión"
          mensaje="Ya reportaste un pago para esta reserva. El equipo de PickyRentCar lo está revisando."
          lineas={lineas}
        >
          <AppButton title="Ver mi reserva" onAction={verReserva} />
          <AppButton
            title="Ir a mis reservas"
            isDark={false}
            onAction={verReservas}
          />
        </Resultado>
      </SafeAreaView>
    );
  }

  const esTransferencia = metodo === "Transferencia";

  return (
    <SafeAreaView style={s.contenedor} edges={["top", "left", "right"]}>
      <Cabecera onVolver={volverAtras} />

      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={s.contenido}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.encabezadoPagina}>
            <Text style={s.codigo}>{numero}</Text>
            <Text style={s.titulo}>Reportar pago</Text>
            <Text style={s.subtitulo}>
              Elige cómo pagaste y envía los datos para que el equipo valide tu
              pago.
            </Text>
          </View>

          {pagoRechazado && (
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
                size={20}
                color={status.cancelada.text}
                style={s.alertaIcono}
              />
              <View style={s.alertaCuerpo}>
                <Text style={[s.alertaTitulo, { color: status.cancelada.text }]}>
                  Tu pago anterior fue rechazado
                </Text>
                <Text style={[s.alertaTexto, { color: status.cancelada.text }]}>
                  {pagoRechazado.motivoRechazo ||
                    "Puedes reportar un nuevo pago."}
                </Text>
              </View>
            </View>
          )}

          {!!reservaData.paymentDueAt && (
            <View
              style={[
                s.alerta,
                {
                  backgroundColor: status.pendientePago.bg,
                  borderColor: status.pendientePago.border,
                },
              ]}
            >
              <MaterialIcons
                name="schedule"
                size={20}
                color={status.pendientePago.text}
                style={s.alertaIcono}
              />
              <View style={s.alertaCuerpo}>
                <Text
                  style={[s.alertaTitulo, { color: status.pendientePago.text }]}
                >
                  Plazo para reportar el pago
                </Text>
                <Text
                  style={[s.alertaTexto, { color: status.pendientePago.text }]}
                >
                  {formatDateTime(reservaData.paymentDueAt)}
                </Text>
              </View>
            </View>
          )}

          <View style={s.tarjeta}>
            <Text style={s.tituloTarjeta}>Resumen de la reserva</Text>
            <Linea valor={nombreVehiculo}>Vehículo</Linea>
            <Linea
              valor={`${formatDate(reservaData.startDate)} – ${formatDate(reservaData.endDate)}`}
            >
              Periodo
            </Linea>
            <Linea valor={`${dias} ${dias === 1 ? "día" : "días"}`}>
              Duración
            </Linea>
            <View style={s.divisor} />
            <View style={s.lineaFila}>
              <Text style={s.totalEtiqueta}>Total a pagar</Text>
              <Text style={s.totalValor}>{total}</Text>
            </View>
          </View>

          <View style={s.tarjeta}>
            <Text style={s.tituloTarjeta}>Método de pago</Text>

            <OpcionMetodo
              icono="account-balance"
              activo={esTransferencia}
              onPress={() => elegirMetodo("Transferencia")}
            >
              <Text style={s.opcionTitulo}>Transferencia</Text>
              <Text style={s.opcionDetalle}>
                Transfiere y adjunta el comprobante.
              </Text>
            </OpcionMetodo>

            <OpcionMetodo
              icono="payments"
              activo={!esTransferencia}
              onPress={() => elegirMetodo("Efectivo")}
            >
              <Text style={s.opcionTitulo}>Efectivo</Text>
              <Text style={s.opcionDetalle}>
                Pagas en efectivo y el equipo confirma al recibirlo.
              </Text>
            </OpcionMetodo>
          </View>

          <View style={s.tarjeta}>
            <Text style={s.tituloTarjeta}>Datos del pago</Text>

            {esTransferencia ? (
              <>
                <DatosBancarios reservationId={reservaData.id} />

                <AppTextInput
                  label="Referencia (opcional)"
                  leftIcon="confirmation-number"
                  value={referencia}
                  onChangeText={(texto) => {
                    if (error) setError("");
                    setReferencia(texto.slice(0, MAX_REFERENCIA));
                  }}
                  placeholder="Número de referencia"
                  autoCapitalize="characters"
                />

                <View style={s.bloqueComprobante}>
                  <Text style={s.etiquetaCampo}>Comprobante</Text>

                  {archivo ? (
                    <View style={s.comprobante}>
                      <Image
                        source={{ uri: archivo.uri }}
                        style={s.miniatura}
                      />
                      <View style={s.comprobanteCuerpo}>
                        <Text style={s.comprobanteNombre} numberOfLines={1}>
                          {archivo.name}
                        </Text>
                        <Text style={s.comprobanteTamano}>
                          {formatSize(archivo.size)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setArchivo(null)}
                        hitSlop={8}
                      >
                        <MaterialIcons
                          name="close"
                          size={20}
                          color={colors.mutedForeground}
                        />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={s.subirComprobante}
                      activeOpacity={0.7}
                      onPress={elegirComprobante}
                    >
                      <MaterialIcons
                        name="upload-file"
                        size={22}
                        color={colors.slate900}
                      />
                      <View style={s.comprobanteCuerpo}>
                        <Text style={s.subirTitulo}>Adjuntar comprobante</Text>
                        <Text style={s.subirDetalle}>
                          JPG, PNG o WEBP · máximo {MAX_ARCHIVO_MB} MB
                        </Text>
                      </View>
                    </TouchableOpacity>
                  )}
                </View>
              </>
            ) : (
              <View style={s.aviso}>
                <MaterialIcons
                  name="info-outline"
                  size={18}
                  color={colors.mutedForeground}
                />
                <Text style={s.avisoTexto}>
                  Pagarás {total} en efectivo. El equipo confirmará el pago
                  cuando lo reciba y coordinará los detalles contigo.
                </Text>
              </View>
            )}

            <AppTextInput
              label="Notas (opcional)"
              leftIcon="description"
              value={notas}
              onChangeText={(texto) => setNotas(texto.slice(0, MAX_NOTAS))}
              placeholder="Algún detalle sobre tu pago"
            />

            {!!error && <Text style={s.textoError}>{error}</Text>}

            <AppButton
              title="Enviar pago"
              isLoading={enviando}
              onAction={enviarPago}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: colors.sidebar },
  flex: { flex: 1 },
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
  subtitulo: {
    fontSize: fontSize.sm,
    lineHeight: theme.lineHeight.tight,
    color: colors.mutedForeground,
  },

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

  tarjeta: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing[4],
    gap: spacing[4],
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  tituloTarjeta: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  lineaFila: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
  },
  lineaEtiqueta: {
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
  },
  lineaValor: {
    flexShrink: 1,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.slate900,
    textAlign: "right",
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

  opcion: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  opcionActiva: {
    borderColor: colors.primary,
    backgroundColor: colors.secondary,
  },
  opcionIcono: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  opcionCuerpo: { flex: 1, gap: 2 },
  opcionTitulo: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  opcionDetalle: {
    fontSize: fontSize.xs,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActivo: { borderColor: colors.primary },
  radioPunto: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },

  bloqueComprobante: { gap: spacing[2] },
  banco: {
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radius.lg,
    backgroundColor: colors.muted,
  },
  bancoTitulo: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  bancoFila: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing[3],
  },
  bancoEtiqueta: { fontSize: fontSize.sm, color: colors.mutedForeground },
  bancoValor: {
    flexShrink: 1,
    textAlign: "right",
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.slate900,
  },
  bancoNumero: { fontSize: fontSize.base, fontVariant: ["tabular-nums"] },
  bancoAyuda: { fontSize: fontSize.xs, color: colors.mutedForeground },
  bancoAviso: { fontSize: fontSize.sm, color: colors.slate900 },
  bancoReintentar: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.sidebarPrimary,
  },
  etiquetaCampo: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.foreground,
  },
  subirComprobante: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.border,
    backgroundColor: colors.secondary,
  },
  subirTitulo: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.slate900,
  },
  subirDetalle: {
    fontSize: fontSize.xs,
    color: colors.mutedForeground,
  },
  comprobante: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.secondary,
  },
  comprobanteCuerpo: { flex: 1, gap: 2 },
  miniatura: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.muted,
  },
  comprobanteNombre: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.slate900,
  },
  comprobanteTamano: {
    fontSize: fontSize.xs,
    color: colors.mutedForeground,
  },

  aviso: {
    flexDirection: "row",
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radius.lg,
    backgroundColor: colors.secondary,
  },
  avisoTexto: {
    flex: 1,
    fontSize: fontSize.sm,
    lineHeight: theme.lineHeight.tight,
    color: colors.mutedForeground,
  },
  textoError: {
    fontSize: fontSize.sm,
    color: colors.destructive,
  },

  resultado: {
    alignItems: "center",
    gap: spacing[3],
    padding: spacing[6],
    paddingTop: spacing[10],
  },
  resultadoIcono: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  resultadoTitulo: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.extrabold,
    color: colors.slate900,
    textAlign: "center",
    letterSpacing: letterSpacing.tight,
  },
  resultadoMensaje: {
    fontSize: fontSize.sm,
    lineHeight: theme.lineHeight.tight,
    color: colors.mutedForeground,
    textAlign: "center",
  },
  resultadoCaja: {
    width: "100%",
    gap: spacing[3],
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    ...shadows.sm,
  },
  resultadoAcciones: {
    width: "100%",
    gap: spacing[2],
    marginTop: spacing[2],
  },
});