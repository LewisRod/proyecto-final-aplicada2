import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { theme } from "../../../constants/Theme";
import { AdminList, Card, Chips, formatoDinero, formatoFecha } from "../../../components/admin/AdminUI";
import { useAccionAdmin, useAdminVehicles } from "../../../features/admin/useAdmin";
import { deleteVehicle, updateVehicleStatus } from "../../../services/api";

const { colors, status, fontSize, fontWeight, radius, spacing } = theme;

// Qué significa cada estado para el cliente: solo "Disponible" sale en el catálogo.
const ESTADOS = {
  available: {
    titulo: "Disponible",
    efecto: "Visible en el catálogo",
    detalle: "Aparece en el catálogo y los clientes lo pueden reservar.",
    icono: "check-circle",
    colores: status.activa,
  },
  in_use: {
    titulo: "En uso",
    efecto: "Oculto del catálogo",
    detalle: "Está rentado o lo estás usando. No aparece en el catálogo.",
    icono: "directions-car",
    colores: status.finalizada,
  },
  maintenance: {
    titulo: "Mantenimiento",
    efecto: "Oculto del catálogo",
    detalle: "Está en el taller o en revisión. No aparece en el catálogo.",
    icono: "build",
    colores: status.pendiente,
  },
};
const ORDEN = ["available", "in_use", "maintenance"];

const nombreDe = (v) => [v.brand, v.model, v.year].filter(Boolean).join(" ") || v.nombre || "Vehículo";

export default function AdminVehiculos() {
  const query = useAdminVehicles();
  const vehiculos = Array.isArray(query.data) ? query.data : [];
  const [filtro, setFiltro] = useState("todos");
  const [editando, setEditando] = useState(null);

  const opciones = [
    { valor: "todos", etiqueta: "Todos", cantidad: vehiculos.length },
    ...ORDEN.map((e) => ({
      valor: e,
      etiqueta: ESTADOS[e].titulo,
      cantidad: vehiculos.filter((v) => v.status === e).length,
    })),
  ];
  const visibles = filtro === "todos" ? vehiculos : vehiculos.filter((v) => v.status === filtro);

  return (
    <>
      <AdminList
        titulo="Vehículos"
        subtitulo="Toca el estado de un vehículo para cambiarlo. Crear y editar con fotos se hace en la web."
        query={query}
        datos={visibles}
        vacio={vehiculos.length ? "No hay vehículos con este estado." : "Todavía no tienes vehículos."}
        cabecera={<Chips opciones={opciones} valor={filtro} onChange={setFiltro} />}
        renderItem={({ item: v }) => <TarjetaVehiculo vehiculo={v} onEstado={() => setEditando(v)} />}
      />
      <HojaEstado vehiculo={editando} onCerrar={() => setEditando(null)} />
    </>
  );
}

function TarjetaVehiculo({ vehiculo: v, onEstado }) {
  const estado = ESTADOS[v.status] ?? ESTADOS.maintenance;
  const c = estado.colores;
  // Entregado a un cliente: el estado lo maneja la renta (vuelve a Disponible al finalizarla).
  const renta = v.rentaActiva;
  return (
    <Card>
      <View style={s.top}>
        {v.imageUrls?.[0] ? (
          <Image source={{ uri: v.imageUrls[0] }} style={s.foto} />
        ) : (
          <View style={[s.foto, s.sinFoto]}>
            <MaterialIcons name="directions-car" size={24} color={colors.slate300} />
          </View>
        )}
        <View style={s.info}>
          <Text style={s.nombre} numberOfLines={1}>
            {nombreDe(v)}
          </Text>
          <Text style={s.placa}>{v.plate}</Text>
          <Text style={s.precio}>
            {formatoDinero(v.dailyPrice)}
            <Text style={s.porDia}> / día</Text>
          </Text>
        </View>
      </View>

      {renta ? (
        <View
          style={[s.estado, { backgroundColor: c.bg, borderColor: c.border }]}
          accessibilityLabel={`Rentado hasta el ${formatoFecha(renta.hasta)}. El estado cambia al finalizar la renta`}
        >
          <View style={[s.punto, { backgroundColor: c.dot }]} />
          <View style={s.estadoTexto}>
            <Text style={[s.estadoTitulo, { color: c.text }]}>Rentado hasta el {formatoFecha(renta.hasta)}</Text>
            <Text style={[s.estadoEfecto, { color: c.text }]}>
              {renta.numero} · vuelve a Disponible al finalizar la renta
            </Text>
          </View>
          <MaterialIcons name="lock" size={18} color={c.text} />
        </View>
      ) : (
        <TouchableOpacity
          style={[s.estado, { backgroundColor: c.bg, borderColor: c.border }]}
          activeOpacity={0.8}
          onPress={onEstado}
          accessibilityRole="button"
          accessibilityLabel={`Estado: ${estado.titulo}. Cambiar estado`}
        >
          <View style={[s.punto, { backgroundColor: c.dot }]} />
          <View style={s.estadoTexto}>
            <Text style={[s.estadoTitulo, { color: c.text }]}>{estado.titulo}</Text>
            <Text style={[s.estadoEfecto, { color: c.text }]}>
              {estado.efecto}
              {v.reservasProximas > 0
                ? ` · ${v.reservasProximas} ${v.reservasProximas === 1 ? "reserva próxima" : "reservas próximas"}`
                : ""}
            </Text>
          </View>
          <Text style={[s.cambiar, { color: c.text }]}>Cambiar</Text>
          <MaterialIcons name="expand-more" size={20} color={c.text} />
        </TouchableOpacity>
      )}
    </Card>
  );
}

/** Hoja inferior: elegir el estado nuevo y confirmarlo. */
function HojaEstado({ vehiculo, onCerrar }) {
  const insets = useSafeAreaInsets();
  const [elegido, setElegido] = useState(null);
  const cambiar = useAccionAdmin(({ id, status: nuevo }) => updateVehicleStatus(id, nuevo));
  const eliminar = useAccionAdmin((id) => deleteVehicle(id));
  const ocupado = cambiar.isPending || eliminar.isPending;

  const actual = vehiculo?.status;
  const seleccion = elegido ?? actual;
  const hayCambio = !!vehiculo && seleccion !== actual;
  const saleDelCatalogo = actual === "available" && seleccion !== "available";
  const proximas = vehiculo?.reservasProximas ?? 0;

  // Eliminar solo desde mantenimiento y sin reservas por venir (el API también lo exige).
  const puedeEliminar = actual === "maintenance" && !hayCambio;

  const cerrar = () => {
    if (ocupado) return;
    setElegido(null);
    onCerrar();
  };

  const guardar = () => {
    cambiar.mutate(
      { id: vehiculo.id, status: seleccion },
      { onSuccess: () => cerrar() },
    );
  };

  const confirmarEliminar = () => {
    Alert.alert(
      "Eliminar vehículo",
      `${nombreDe(vehiculo)} (${vehiculo.plate}) desaparecerá del panel y del catálogo. Si tuvo reservas, su historial y sus pagos se conservan.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: () =>
            eliminar.mutate(vehiculo.id, {
              onSuccess: (r) => {
                setElegido(null);
                onCerrar();
                if (r?.mensaje) Alert.alert("Listo", r.mensaje);
              },
            }),
        },
      ],
    );
  };

  return (
    <Modal visible={!!vehiculo} transparent animationType="slide" onRequestClose={cerrar} statusBarTranslucent>
      <Pressable style={s.fondo} onPress={cerrar}>
        <Pressable style={[s.hoja, { paddingBottom: spacing[5] + insets.bottom }]} onPress={() => {}}>
          <View style={s.asa} />
          <View style={s.hojaCabecera}>
            <View style={{ flex: 1 }}>
              <Text style={s.hojaTitulo}>Estado del vehículo</Text>
              {vehiculo ? (
                <Text style={s.hojaSub} numberOfLines={1}>
                  {nombreDe(vehiculo)} · {vehiculo.plate}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={cerrar} hitSlop={8} accessibilityLabel="Cerrar">
              <MaterialIcons name="close" size={22} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <View style={s.opciones} accessibilityRole="radiogroup">
            {ORDEN.map((clave) => {
              const e = ESTADOS[clave];
              const activo = seleccion === clave;
              return (
                <TouchableOpacity
                  key={clave}
                  style={[s.opcion, activo && { borderColor: e.colores.dot, backgroundColor: e.colores.bg }]}
                  activeOpacity={0.8}
                  onPress={() => setElegido(clave)}
                  disabled={ocupado}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activo }}
                >
                  <View style={[s.opcionIcono, { backgroundColor: e.colores.bg }]}>
                    <MaterialIcons name={e.icono} size={20} color={e.colores.text} />
                  </View>
                  <View style={s.opcionTexto}>
                    <Text style={s.opcionTitulo}>
                      {e.titulo}
                      {clave === actual ? <Text style={s.actual}>  · actual</Text> : null}
                    </Text>
                    <Text style={s.opcionDetalle}>{e.detalle}</Text>
                  </View>
                  <MaterialIcons
                    name={activo ? "radio-button-checked" : "radio-button-unchecked"}
                    size={22}
                    color={activo ? e.colores.text : colors.slate300}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          {hayCambio && seleccion !== "available" && proximas > 0 ? (
            <View style={s.aviso}>
              <MaterialIcons name="warning-amber" size={18} color={status.pendiente.text} />
              <Text style={s.avisoTexto}>
                Tiene {proximas} {proximas === 1 ? "reserva próxima" : "reservas próximas"}. No se cancelan:
                avisa a los clientes si no vas a poder entregarlo.
              </Text>
            </View>
          ) : saleDelCatalogo ? (
            <Text style={s.nota}>Dejará de aparecer en el catálogo. Las reservas que ya tiene no cambian.</Text>
          ) : null}

          <TouchableOpacity
            style={[s.guardar, !hayCambio && s.guardarOff]}
            activeOpacity={0.85}
            onPress={guardar}
            disabled={!hayCambio || ocupado}
          >
            {cambiar.isPending ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={[s.guardarTexto, !hayCambio && s.guardarTextoOff]}>
                {hayCambio ? `Cambiar a ${ESTADOS[seleccion].titulo}` : "Elige un estado nuevo"}
              </Text>
            )}
          </TouchableOpacity>

          {puedeEliminar ? (
            proximas > 0 ? (
              <Text style={s.eliminarNota}>
                Para eliminarlo, primero cancela {proximas === 1 ? "su reserva próxima" : `sus ${proximas} reservas próximas`}.
              </Text>
            ) : (
              <TouchableOpacity
                style={s.eliminar}
                onPress={confirmarEliminar}
                disabled={ocupado}
                accessibilityRole="button"
              >
                {eliminar.isPending ? (
                  <ActivityIndicator color={status.cancelada.text} />
                ) : (
                  <>
                    <MaterialIcons name="delete-outline" size={18} color={status.cancelada.text} />
                    <Text style={s.eliminarTexto}>Eliminar vehículo</Text>
                  </>
                )}
              </TouchableOpacity>
            )
          ) : actual !== "maintenance" && !hayCambio ? (
            <Text style={s.eliminarNota}>Para eliminarlo, ponlo primero en mantenimiento.</Text>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", gap: spacing[3] },
  foto: { width: 84, height: 64, borderRadius: radius.lg, backgroundColor: colors.muted },
  sinFoto: { alignItems: "center", justifyContent: "center" },
  info: { flex: 1, gap: 2, justifyContent: "center" },
  nombre: { fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.foreground },
  placa: { fontSize: fontSize.xs, color: colors.mutedForeground, letterSpacing: 0.4 },
  precio: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.foreground, fontVariant: ["tabular-nums"] },
  porDia: { fontSize: fontSize.xs, fontWeight: fontWeight.normal, color: colors.mutedForeground },

  estado: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    marginTop: spacing[1],
    paddingHorizontal: spacing[3],
    minHeight: 52,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  punto: { width: 8, height: 8, borderRadius: 4 },
  estadoTexto: { flex: 1, gap: 1 },
  estadoTitulo: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  estadoEfecto: { fontSize: fontSize.xs },
  cambiar: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },

  fondo: { flex: 1, backgroundColor: colors.overlayDrawer, justifyContent: "flex-end" },
  hoja: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius["3xl"],
    borderTopRightRadius: radius["3xl"],
    paddingHorizontal: spacing[5],
    paddingTop: spacing[2],
    gap: spacing[4],
  },
  asa: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border },
  hojaCabecera: { flexDirection: "row", alignItems: "flex-start", gap: spacing[3] },
  hojaTitulo: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.foreground },
  hojaSub: { fontSize: fontSize.sm, color: colors.mutedForeground, marginTop: 2 },
  opciones: { gap: spacing[2] },
  opcion: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  opcionIcono: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  opcionTexto: { flex: 1, gap: 2 },
  opcionTitulo: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.foreground },
  actual: { fontSize: fontSize.xs, fontWeight: fontWeight.medium, color: colors.mutedForeground },
  opcionDetalle: { fontSize: fontSize.xs, lineHeight: 17, color: colors.mutedForeground },
  nota: { fontSize: fontSize.xs, lineHeight: 17, color: status.pendiente.text },
  aviso: {
    flexDirection: "row",
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radius.lg,
    backgroundColor: status.pendiente.bg,
    borderWidth: 1,
    borderColor: status.pendiente.border,
  },
  avisoTexto: { flex: 1, fontSize: fontSize.xs, lineHeight: 17, color: status.pendiente.text },
  guardar: {
    minHeight: 50,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  guardarOff: { backgroundColor: colors.muted },
  guardarTexto: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.white },
  guardarTextoOff: { color: colors.mutedForeground },
  eliminar: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
  },
  eliminarTexto: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: status.cancelada.text },
  eliminarNota: { fontSize: fontSize.xs, lineHeight: 17, color: colors.mutedForeground, textAlign: "center" },
});
