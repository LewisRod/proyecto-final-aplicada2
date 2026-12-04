import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { theme } from "../../constants/Theme";
import AppButton from "./AppButton";

const { colors, status, spacing, fontSize, fontWeight, radius, shadows } = theme;

const ETIQUETAS_ESTADO = {
  pendiente: "Pendiente",
  pendiente_pago: "Pendiente de pago",
  confirmada: "Confirmada",
  activa: "Activa",
  finalizada: "Finalizada",
  cancelada: "Cancelada",
};

export default function ModalBookingCompleted({
  visible,
  codigo,
  estado = "pendiente",
  vehiculo,
  fechas,
  total,
  onIrInicio,
  onVerReservas,
}) {
  const codigoFormateado = codigo
    ? String(codigo).startsWith("#")
      ? codigo
      : `#${codigo}`
    : "#PRC-0001";

  const estiloEstado = status?.[estado] || {
    bg: "#fef3c7",
    border: "#fcd34d",
    text: "#b45309",
    dot: "#f59e0b",
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onIrInicio}>
      <View style={style.fondo}>
        <View style={style.tarjeta}>
          <View style={style.iconoCirculo}>
            <MaterialIcons name="check-circle" size={28} color={status.disponible.text} />
          </View>

          <View style={style.encabezado}>
            <Text style={style.titulo}>¡Reserva completada!</Text>
            <Text style={style.subtitulo}>
              Tu solicitud ha sido registrada correctamente. Nos pondremos en contacto contigo pronto.
            </Text>
          </View>

          <View style={style.resumen}>
            <View style={style.fila}>
              <Text style={style.etiqueta}>Código de reserva</Text>
              <Text style={[style.valor, style.derecha]}>{codigoFormateado}</Text>
            </View>

            <View style={style.fila}>
              <Text style={style.etiqueta}>Estado</Text>
              <View
                style={[
                  style.badgeEstado,
                  {
                    backgroundColor: estiloEstado.bg,
                    borderColor: estiloEstado.border,
                  },
                ]}
              >
                <View style={[style.puntoEstado, { backgroundColor: estiloEstado.dot }]} />
                <Text style={[style.textoEstado, { color: estiloEstado.text }]}>
                  {ETIQUETAS_ESTADO[estado] || "Pendiente"}
                </Text>
              </View>
            </View>

            <View style={style.fila}>
              <Text style={style.etiqueta}>Vehículo</Text>
              <Text style={[style.valor, style.derecha]} numberOfLines={1}>
                {vehiculo}
              </Text>
            </View>

            <View style={style.fila}>
              <Text style={style.etiqueta}>Fechas</Text>
              <Text style={[style.valor, style.derecha]}>{fechas}</Text>
            </View>

            <View style={[style.fila, style.filaTotal]}>
              <Text style={style.etiqueta}>Total estimado</Text>
              <Text style={style.valorTotal}>{total}</Text>
            </View>
          </View>

          <View style={style.acciones}>
            <AppButton title="Ir al inicio" onAction={onIrInicio} />

            <TouchableOpacity
              style={style.botonSecundario}
              onPress={onVerReservas}
              activeOpacity={0.7}
            >
              <Text style={style.textoSecundario}>Ver mis reservas</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const style = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: colors.overlayDrawer,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing[4],
  },
  tarjeta: {
    width: "100%",
    maxWidth: 384,
    backgroundColor: colors.white,
    borderRadius: radius["3xl"],
    padding: spacing[6],
    alignItems: "center",
    gap: spacing[5],
    ...shadows.xl,
  },
  iconoCirculo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: status.disponible.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  encabezado: {
    alignItems: "center",
    gap: 6,
  },
  titulo: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
    textAlign: "center",
  },
  subtitulo: {
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
    textAlign: "center",
    lineHeight: 20,
  },
  resumen: {
    width: "100%",
    backgroundColor: colors.secondary,
    borderRadius: radius["2xl"],
    padding: spacing[4],
    gap: spacing[3],
  },
  fila: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
  },
  filaTotal: {
    paddingTop: spacing[1],
  },
  etiqueta: {
    fontSize: fontSize.sm,
    color: colors.mutedForeground,
  },
  valor: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.slate900,
  },
  derecha: {
    flex: 1,
    textAlign: "right",
  },
  badgeEstado: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: spacing[3],
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  puntoEstado: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  textoEstado: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  valorTotal: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.slate900,
  },
  acciones: {
    width: "100%",
    gap: spacing[2],
    paddingTop: spacing[1],
  },
  botonSecundario: {
    width: "100%",
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[6],
    borderRadius: radius.full,
    alignItems: "center",
  },
  textoSecundario: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.mutedForeground,
  },
});