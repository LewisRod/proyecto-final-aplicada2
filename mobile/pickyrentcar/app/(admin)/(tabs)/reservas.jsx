import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { theme } from "../../../constants/Theme";
import {
  Acciones,
  AdminList,
  Card,
  Chips,
  Fila,
  StatusBadge,
  confirmar,
  formatoDinero,
  formatoFecha,
} from "../../../components/admin/AdminUI";
import { useAccionAdmin, useAdminReservations } from "../../../features/admin/useAdmin";
import {
  acceptReservation,
  cancelReservationAdmin,
  deliverReservation,
  finishReservation,
} from "../../../services/api";

const { colors, fontSize, fontWeight } = theme;

const FILTROS = [
  { valor: "todas", etiqueta: "Todas" },
  { valor: "pendiente", etiqueta: "Pendientes" },
  { valor: "pendiente_pago", etiqueta: "Por pagar" },
  { valor: "confirmada", etiqueta: "Confirmadas" },
  { valor: "activa", etiqueta: "En curso" },
  { valor: "finalizada", etiqueta: "Finalizadas" },
  { valor: "cancelada", etiqueta: "Canceladas" },
];
const CANCELABLES = ["pendiente", "pendiente_pago", "confirmada"];

// Hoy (fecha del teléfono) como "AAAA-MM-DD": el vehículo se entrega desde el día de recogida.
const hoyTexto = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function AdminReservas() {
  const query = useAdminReservations();
  const [filtro, setFiltro] = useState("pendiente");
  const aceptar = useAccionAdmin(acceptReservation);
  const cancelar = useAccionAdmin(cancelReservationAdmin);
  const entregar = useAccionAdmin(deliverReservation);
  const finalizar = useAccionAdmin(finishReservation);

  const reservas = Array.isArray(query.data) ? query.data : [];
  const opciones = useMemo(
    () =>
      FILTROS.map((f) => ({
        ...f,
        cantidad: f.valor === "todas" ? reservas.length : reservas.filter((r) => r.status === f.valor).length,
      })),
    [reservas],
  );
  const visibles = filtro === "todas" ? reservas : reservas.filter((r) => r.status === filtro);
  // Muestra el spinner solo en la tarjeta que se está procesando.
  const cargando = (m, id) => m.isPending && m.variables === id;

  return (
    <AdminList
      titulo="Reservas"
      subtitulo="Reservas de tus vehículos"
      query={query}
      datos={visibles}
      vacio="No hay reservas en este estado."
      cabecera={<Chips opciones={opciones} valor={filtro} onChange={setFiltro} />}
      renderItem={({ item: r }) => (
        <Card>
          <View style={s.top}>
            <Text style={s.numero}>{r.numero}</Text>
            <StatusBadge estado={r.status} />
          </View>
          <Text style={s.vehiculo}>
            {[r.vehiculo?.brand, r.vehiculo?.model].filter(Boolean).join(" ") || r.vehiculo?.nombre || "Vehículo"}
            {r.vehiculo?.plate ? ` · ${r.vehiculo.plate}` : ""}
          </Text>
          <Fila etiqueta="Cliente" valor={r.clientName || "—"} />
          {r.clientPhone ? <Fila etiqueta="Teléfono" valor={r.clientPhone} /> : null}
          <Fila etiqueta="Fechas" valor={`${formatoFecha(r.startDate)} – ${formatoFecha(r.endDate)} (${r.days} d)`} />
          <Fila etiqueta="Total" valor={formatoDinero(r.totalPrice)} />
          {r.status === "pendiente_pago" && r.paymentDueAt ? (
            <Fila etiqueta="Pagar antes de" valor={new Date(r.paymentDueAt).toLocaleString("es-DO")} />
          ) : null}
          {r.location ? <Fila etiqueta="Ubicación" valor={r.location} /> : null}
          {r.notes ? <Text style={s.notas}>“{r.notes}”</Text> : null}
          <Acciones
            acciones={[
              r.status === "pendiente" && {
                titulo: "Aceptar",
                principal: true,
                cargando: cargando(aceptar, r.id),
                onPress: () =>
                  confirmar("Aceptar reserva", "El cliente tendrá 48 horas para pagar.", () => aceptar.mutate(r.id), "Aceptar"),
              },
              r.status === "confirmada" &&
                (String(r.startDate).slice(0, 10) > hoyTexto()
                  ? { titulo: `Entregar desde el ${formatoFecha(r.startDate)}`, deshabilitado: true }
                  : {
                      titulo: "Entregar vehículo",
                      principal: true,
                      cargando: cargando(entregar, r.id),
                      onPress: () =>
                        confirmar(
                          "Entregar vehículo",
                          "La renta pasará a En curso y el vehículo quedará En uso hasta que la finalices.",
                          () => entregar.mutate(r.id),
                          "Entregar",
                        ),
                    }),
              r.status === "activa" && {
                titulo: "Finalizar renta",
                principal: true,
                cargando: cargando(finalizar, r.id),
                onPress: () =>
                  confirmar(
                    "Finalizar renta",
                    "El vehículo fue devuelto y volverá a estar Disponible en el catálogo.",
                    () => finalizar.mutate(r.id),
                    "Finalizar",
                  ),
              },
              CANCELABLES.includes(r.status) && {
                titulo: "Cancelar",
                peligro: true,
                cargando: cargando(cancelar, r.id),
                onPress: () =>
                  confirmar(
                    "Cancelar reserva",
                    r.status === "confirmada"
                      ? "Esta reserva ya está pagada. La devolución se gestiona aparte."
                      : "Esta acción no se puede deshacer.",
                    () => cancelar.mutate(r.id),
                    "Cancelar reserva",
                  ),
              },
            ]}
          />
        </Card>
      )}
    />
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  numero: { fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.foreground },
  vehiculo: { fontSize: fontSize.sm, color: colors.mutedForeground },
  notas: { fontSize: fontSize.sm, color: colors.mutedForeground, fontStyle: "italic" },
});
