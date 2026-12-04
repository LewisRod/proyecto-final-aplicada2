import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { theme } from "../../constants/Theme";
import AppButton from "./AppButton";

const { colors, status, spacing, fontSize, fontWeight, radius, shadows } = theme;

export default function ModalConfirmBooking({
  visible,
  vehiculo,
  fechas,
  total,
  cargando = false,
  onConfirmar,
  onCancelar,
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancelar}>
      <View style={style.fondo}>
        <View style={style.tarjeta}>
          <View style={style.iconoCirculo}>
            <MaterialIcons name="verified-user" size={28} color={status.disponible.text} />
          </View>

          <View style={style.encabezado}>
            <Text style={style.titulo}>¿Confirmar tu reserva?</Text>
            <Text style={style.subtitulo}>
              Revisa los detalles antes de finalizar tu solicitud.
            </Text>
          </View>

          <View style={style.resumen}>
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
            <AppButton
              title="Sí, confirmar reserva"
              onAction={onConfirmar}
              isLoading={cargando}
            />

            <TouchableOpacity
              style={style.botonCancelar}
              onPress={onCancelar}
              disabled={cargando}
              activeOpacity={0.7}
            >
              <Text style={style.textoCancelar}>Volver y editar</Text>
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
  botonCancelar: {
    width: "100%",
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[6],
    borderRadius: radius.full,
    alignItems: "center",
  },
  textoCancelar: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.mutedForeground,
  },
});