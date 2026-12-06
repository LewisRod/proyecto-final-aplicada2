import { Image, StyleSheet, Text, View } from "react-native";
import { theme } from "../../../constants/Theme";
import {
  Acciones,
  AdminList,
  Card,
  Fila,
  StatusBadge,
  formatoDinero,
} from "../../../components/admin/AdminUI";
import { useAccionAdmin, useAdminVehicles } from "../../../features/admin/useAdmin";
import { updateVehicleStatus } from "../../../services/api";

const { colors, fontSize, fontWeight, radius, spacing } = theme;

const ESTADOS = [
  { valor: "available", titulo: "Disponible" },
  { valor: "in_use", titulo: "En uso" },
  { valor: "maintenance", titulo: "Mantenimiento" },
];

export default function AdminVehiculos() {
  const query = useAdminVehicles();
  const cambiar = useAccionAdmin(({ id, status }) => updateVehicleStatus(id, status));
  const vehiculos = Array.isArray(query.data) ? query.data : [];

  return (
    <AdminList
      titulo="Vehículos"
      subtitulo="Crear y editar vehículos con fotos se hace en la web."
      query={query}
      datos={vehiculos}
      vacio="Todavía no tienes vehículos."
      renderItem={({ item: v }) => (
        <Card>
          <View style={s.top}>
            {v.imageUrls?.[0] ? (
              <Image source={{ uri: v.imageUrls[0] }} style={s.foto} />
            ) : (
              <View style={[s.foto, s.sinFoto]} />
            )}
            <View style={s.info}>
              <Text style={s.nombre} numberOfLines={1}>
                {[v.brand, v.model, v.year].filter(Boolean).join(" ")}
              </Text>
              <Text style={s.placa}>{v.plate}</Text>
              <StatusBadge estado={v.status} />
            </View>
          </View>
          <Fila etiqueta="Precio por día" valor={formatoDinero(v.dailyPrice)} />
          <Text style={s.cambiar}>Cambiar estado</Text>
          <Acciones
            acciones={ESTADOS.filter((e) => e.valor !== v.status).map((e) => ({
              titulo: e.titulo,
              cargando: cambiar.isPending && cambiar.variables?.id === v.id && cambiar.variables?.status === e.valor,
              onPress: () => cambiar.mutate({ id: v.id, status: e.valor }),
            }))}
          />
        </Card>
      )}
    />
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", gap: spacing[3] },
  foto: { width: 84, height: 64, borderRadius: radius.lg, backgroundColor: colors.muted },
  sinFoto: { borderWidth: 1, borderColor: colors.border },
  info: { flex: 1, gap: 4 },
  nombre: { fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.foreground },
  placa: { fontSize: fontSize.xs, color: colors.mutedForeground },
  cambiar: { fontSize: fontSize.xs, color: colors.mutedForeground, marginTop: spacing[1] },
});
