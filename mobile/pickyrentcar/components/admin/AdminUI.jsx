// Piezas compartidas del panel de administrador.
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { theme } from "../../constants/Theme";
import AppButton from "../ui/AppButton";

const { colors, status, spacing, fontSize, fontWeight, radius } = theme;

/** Etiquetas y colores de estados de reservas, pagos, vehículos y solicitudes. */
export const ESTADOS = {
  pendiente: { etiqueta: "Pendiente", colores: status.pendiente },
  pendiente_pago: { etiqueta: "Por pagar", colores: status.pendientePago },
  confirmada: { etiqueta: "Confirmada", colores: status.activa },
  activa: { etiqueta: "En curso", colores: status.activa },
  finalizada: { etiqueta: "Finalizada", colores: status.finalizada },
  cancelada: { etiqueta: "Cancelada", colores: status.cancelada },
  completado: { etiqueta: "Completado", colores: status.activa },
  fallido: { etiqueta: "Rechazado", colores: status.cancelada },
  reembolsado: { etiqueta: "Reembolsado", colores: status.finalizada },
  available: { etiqueta: "Disponible", colores: status.activa },
  in_use: { etiqueta: "En uso", colores: status.finalizada },
  maintenance: { etiqueta: "Mantenimiento", colores: status.pendiente },
  aprobada: { etiqueta: "Aprobada", colores: status.activa },
  rechazada: { etiqueta: "Rechazada", colores: status.cancelada },
};

export function StatusBadge({ estado, etiqueta }) {
  const info = ESTADOS[estado] ?? { etiqueta: estado, colores: status.finalizada };
  const c = info.colores;
  return (
    <View style={[s.badge, { backgroundColor: c.bg, borderColor: c.border }]}>
      <Text style={[s.badgeText, { color: c.text }]}>{etiqueta ?? info.etiqueta}</Text>
    </View>
  );
}

export const formatoDinero = (valor) =>
  `RD$${Number(valor ?? 0).toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** "2027-01-10T00:00:00.000Z" → "10 ene 2027" (sin desfase de zona horaria). */
export const formatoFecha = (valor) => {
  if (!valor) return "—";
  const [a, m, d] = String(valor).slice(0, 10).split("-");
  return `${Number(d)} ${MESES[Number(m) - 1]} ${a}`;
};

/** Filtros en forma de chips con contador. */
export function Chips({ opciones, valor, onChange }) {
  return (
    <View style={s.chips}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <TouchableOpacity
            key={o.valor}
            onPress={() => onChange(o.valor)}
            style={[s.chip, activo && s.chipActivo]}
            activeOpacity={0.8}
          >
            <Text style={[s.chipText, activo && s.chipTextActivo]}>
              {o.etiqueta}
              {o.cantidad !== undefined ? ` (${o.cantidad})` : ""}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** Pantalla con título, filtros opcionales y lista con estados de carga/vacío/error. */
export function AdminList({ titulo, subtitulo, query, datos, renderItem, vacio, cabecera }) {
  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <FlatList
        data={datos}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={s.lista}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={query.refetch} />}
        ListHeaderComponent={
          <View style={s.header}>
            <Text style={s.titulo}>{titulo}</Text>
            {subtitulo ? <Text style={s.subtitulo}>{subtitulo}</Text> : null}
            {cabecera}
          </View>
        }
        ListEmptyComponent={
          query.isLoading ? (
            <ActivityIndicator style={{ marginTop: spacing[10] }} color={colors.sidebarPrimary} />
          ) : query.isError ? (
            <View style={s.vacio}>
              <Text style={s.error}>{query.error?.message || "No se pudo cargar."}</Text>
              <AppButton title="Reintentar" isDark={false} onAction={() => query.refetch()} style={{ marginTop: spacing[3] }} />
            </View>
          ) : (
            <View style={s.vacio}>
              <MaterialIcons name="inbox" size={36} color={colors.mutedForeground} />
              <Text style={s.vacioText}>{vacio}</Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

export function Card({ children }) {
  return <View style={s.card}>{children}</View>;
}

export function Fila({ etiqueta, valor }) {
  return (
    <View style={s.fila}>
      <Text style={s.filaEtiqueta}>{etiqueta}</Text>
      <Text style={s.filaValor} numberOfLines={2}>{valor}</Text>
    </View>
  );
}

/** Botones de acción de una tarjeta. `peligro` = acción destructiva; `deshabilitado` = aún no se puede. */
export function Acciones({ acciones }) {
  const visibles = acciones.filter(Boolean);
  if (!visibles.length) return null;
  return (
    <View style={s.acciones}>
      {visibles.map((a) => (
        <TouchableOpacity
          key={a.titulo}
          onPress={a.onPress}
          disabled={a.cargando || a.deshabilitado}
          activeOpacity={0.8}
          style={[
            s.accion,
            a.principal && s.accionPrincipal,
            a.peligro && s.accionPeligro,
            a.deshabilitado && s.accionDeshabilitada,
          ]}
          accessibilityState={{ disabled: !!(a.cargando || a.deshabilitado) }}
        >
          {a.cargando ? (
            <ActivityIndicator size="small" color={a.principal ? colors.white : colors.foreground} />
          ) : (
            <Text
              style={[
                s.accionText,
                a.principal && { color: colors.white },
                a.peligro && { color: colors.destructive },
                a.deshabilitado && { color: colors.mutedForeground },
              ]}
            >
              {a.titulo}
            </Text>
          )}
        </TouchableOpacity>
      ))}
    </View>
  );
}

/** Pide confirmación antes de una acción (Alert nativo). */
export const confirmar = (titulo, mensaje, onSi, textoSi = "Sí") =>
  Alert.alert(titulo, mensaje, [
    { text: "No", style: "cancel" },
    { text: textoSi, style: "destructive", onPress: onSi },
  ]);

/** Modal para escribir un motivo (rechazar pago o solicitud). */
export function MotivoModal({ visible, titulo, onCancelar, onEnviar, cargando }) {
  const [motivo, setMotivo] = useState("");
  const cerrar = () => {
    setMotivo("");
    onCancelar();
  };
  const valido = motivo.trim().length >= 3;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={cerrar}>
      <View style={s.modalFondo}>
        <View style={s.modal}>
          <Text style={s.modalTitulo}>{titulo}</Text>
          <TextInput
            value={motivo}
            onChangeText={setMotivo}
            placeholder="Escribe el motivo"
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={500}
            style={s.input}
          />
          <View style={s.modalBotones}>
            <AppButton title="Cancelar" isDark={false} onAction={cerrar} style={s.modalBoton} />
            <AppButton
              title="Enviar"
              disabled={!valido}
              isLoading={cargando}
              onAction={async () => {
                await onEnviar(motivo.trim());
                setMotivo("");
              }}
              style={s.modalBoton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Muestra el error de una acción sin romper la pantalla. */
export const avisarError = (error) =>
  Alert.alert("No se pudo completar", error?.message || "Inténtalo de nuevo.");

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  lista: { padding: spacing[4], paddingBottom: spacing[10], gap: spacing[3] },
  header: { marginBottom: spacing[2], gap: spacing[1] },
  titulo: { fontSize: fontSize["2xl"], fontWeight: fontWeight.bold, color: colors.foreground },
  subtitulo: { fontSize: fontSize.sm, color: colors.mutedForeground },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2], marginTop: spacing[3] },
  chip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1] + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  chipActivo: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: fontSize.xs, color: colors.foreground, fontWeight: fontWeight.medium },
  chipTextActivo: { color: colors.primaryForeground },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[4],
    gap: spacing[2],
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  badgeText: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  fila: { flexDirection: "row", justifyContent: "space-between", gap: spacing[3] },
  filaEtiqueta: { fontSize: fontSize.sm, color: colors.mutedForeground },
  filaValor: { fontSize: fontSize.sm, color: colors.foreground, fontWeight: fontWeight.medium, flexShrink: 1, textAlign: "right" },
  acciones: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2], marginTop: spacing[2] },
  accion: {
    flexGrow: 1,
    minHeight: 40,
    paddingHorizontal: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  accionPrincipal: { backgroundColor: colors.primary, borderColor: colors.primary },
  accionPeligro: { borderColor: status.cancelada.border, backgroundColor: status.cancelada.bg },
  accionDeshabilitada: { backgroundColor: colors.muted, borderColor: colors.muted },
  accionText: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.foreground },
  vacio: { alignItems: "center", marginTop: spacing[10], gap: spacing[2], paddingHorizontal: spacing[6] },
  vacioText: { color: colors.mutedForeground, fontSize: fontSize.sm, textAlign: "center" },
  error: { color: colors.destructive, fontSize: fontSize.sm, textAlign: "center" },
  modalFondo: { flex: 1, backgroundColor: colors.overlayDrawer, justifyContent: "center", padding: spacing[5] },
  modal: { backgroundColor: colors.white, borderRadius: radius["2xl"], padding: spacing[5], gap: spacing[3] },
  modalTitulo: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.foreground },
  input: {
    minHeight: 90,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.lg,
    padding: spacing[3],
    textAlignVertical: "top",
    color: colors.foreground,
    fontSize: fontSize.sm,
  },
  modalBotones: { flexDirection: "row", gap: spacing[2] },
  modalBoton: { flex: 1, width: "auto" },
});
