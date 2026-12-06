import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { theme } from "../../../constants/Theme";
import useAuth from "../../../context/AuthContext";
import { esSuperadmin } from "../../../utils/roles.js";
import {
  Acciones,
  AdminList,
  Card,
  Chips,
  Fila,
  MotivoModal,
  StatusBadge,
  confirmar,
  formatoFecha,
} from "../../../components/admin/AdminUI";
import { useAccionAdmin, useAdminRequests } from "../../../features/admin/useAdmin";
import { approveAdminRequest, rejectAdminRequest } from "../../../services/api";

const { colors, fontSize, fontWeight } = theme;

const FILTROS = [
  { valor: "pendiente", etiqueta: "Pendientes" },
  { valor: "aprobada", etiqueta: "Aprobadas" },
  { valor: "rechazada", etiqueta: "Rechazadas" },
];

export default function SuperadminSolicitudes() {
  const { user } = useAuth();
  // La pestaña está oculta para admins; esto cubre un enlace directo.
  if (!esSuperadmin(user)) return <Redirect href="/(admin)/(tabs)/reservas" />;
  return <Solicitudes />;
}

function Solicitudes() {
  const [estado, setEstado] = useState("pendiente");
  const query = useAdminRequests(estado);
  const [rechazando, setRechazando] = useState(null);
  const aprobar = useAccionAdmin(approveAdminRequest);
  const rechazar = useAccionAdmin(({ id, motivo }) => rejectAdminRequest(id, motivo));
  const solicitudes = Array.isArray(query.data) ? query.data : [];

  return (
    <>
      <AdminList
        titulo="Solicitudes de admin"
        subtitulo="Clientes que piden ser administradores"
        query={query}
        datos={solicitudes}
        vacio="No hay solicitudes en este estado."
        cabecera={<Chips opciones={FILTROS} valor={estado} onChange={setEstado} />}
        renderItem={({ item: sol }) => (
          <Card>
            <View style={s.top}>
              <Text style={s.nombre} numberOfLines={1}>{sol.usuario?.nombre ?? "—"}</Text>
              <StatusBadge estado={sol.estado} />
            </View>
            <Fila etiqueta="Correo" valor={sol.usuario?.email ?? "—"} />
            <Fila etiqueta="Negocio" valor={sol.nombreNegocio ?? "—"} />
            <Fila etiqueta="Teléfono" valor={sol.telefono ?? "—"} />
            <Fila etiqueta="Enviada" valor={formatoFecha(sol.createdAt)} />
            {sol.mensaje ? <Text style={s.mensaje}>“{sol.mensaje}”</Text> : null}
            {sol.motivoRechazo ? <Text style={s.motivo}>Motivo: {sol.motivoRechazo}</Text> : null}
            {sol.revisadoPor ? <Fila etiqueta="Revisó" valor={sol.revisadoPor.nombre} /> : null}
            {sol.estado === "pendiente" ? (
              <Acciones
                acciones={[
                  {
                    titulo: "Aprobar",
                    principal: true,
                    cargando: aprobar.isPending && aprobar.variables === sol.id,
                    onPress: () =>
                      confirmar(
                        "Aprobar solicitud",
                        `${sol.usuario?.nombre ?? "El usuario"} pasará a ser administrador.`,
                        () => aprobar.mutate(sol.id),
                        "Aprobar",
                      ),
                  },
                  { titulo: "Rechazar", peligro: true, onPress: () => setRechazando(sol) },
                ]}
              />
            ) : null}
          </Card>
        )}
      />
      <MotivoModal
        visible={Boolean(rechazando)}
        titulo="¿Por qué rechazas la solicitud?"
        cargando={rechazar.isPending}
        onCancelar={() => setRechazando(null)}
        onEnviar={async (motivo) => {
          try {
            await rechazar.mutateAsync({ id: rechazando.id, motivo });
            setRechazando(null);
          } catch {
            // El error ya se mostró en un aviso.
          }
        }}
      />
    </>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  nombre: { flex: 1, fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.foreground },
  mensaje: { fontSize: fontSize.sm, color: colors.mutedForeground, fontStyle: "italic" },
  motivo: { fontSize: fontSize.sm, color: colors.destructive },
});
