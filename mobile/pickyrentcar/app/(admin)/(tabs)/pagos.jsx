import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { theme } from "../../../constants/Theme";
import {
  Acciones,
  AdminList,
  Card,
  Chips,
  Fila,
  MotivoModal,
  StatusBadge,
  avisarError,
  confirmar,
  formatoDinero,
  formatoFecha,
} from "../../../components/admin/AdminUI";
import { useAccionAdmin, useAdminPayments } from "../../../features/admin/useAdmin";
import { confirmPayment, getReceiptUrl, rejectPayment } from "../../../services/api";

const { colors, fontSize, fontWeight } = theme;

const FILTROS = [
  { valor: "pendiente", etiqueta: "En revisión" },
  { valor: "completado", etiqueta: "Completados" },
  { valor: "fallido", etiqueta: "Rechazados" },
  { valor: "todos", etiqueta: "Todos" },
];

export default function AdminPagos() {
  const query = useAdminPayments();
  const [filtro, setFiltro] = useState("pendiente");
  const [rechazando, setRechazando] = useState(null);
  const [abriendo, setAbriendo] = useState(null);
  const confirmarPago = useAccionAdmin(confirmPayment);
  const rechazar = useAccionAdmin(({ id, motivo }) => rejectPayment(id, motivo));

  // Más recientes primero.
  const pagos = useMemo(
    () => (Array.isArray(query.data) ? [...query.data] : []).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    [query.data],
  );
  const opciones = FILTROS.map((f) => ({
    ...f,
    cantidad: f.valor === "todos" ? pagos.length : pagos.filter((p) => p.estado === f.valor).length,
  }));
  const visibles = filtro === "todos" ? pagos : pagos.filter((p) => p.estado === filtro);

  // El comprobante es privado: se pide una URL firmada (10 min) y se abre.
  const verComprobante = async (pago) => {
    try {
      setAbriendo(pago.id);
      const { url } = await getReceiptUrl(pago.comprobantePath);
      await WebBrowser.openBrowserAsync(url);
    } catch (error) {
      avisarError(error);
    } finally {
      setAbriendo(null);
    }
  };

  return (
    <>
      <AdminList
        titulo="Pagos"
        subtitulo="Pagos informados por tus clientes"
        query={query}
        datos={visibles}
        vacio="No hay pagos en este estado."
        cabecera={<Chips opciones={opciones} valor={filtro} onChange={setFiltro} />}
        renderItem={({ item: p }) => (
          <Card>
            <View style={s.top}>
              <Text style={s.monto}>{formatoDinero(p.monto)}</Text>
              <StatusBadge estado={p.estado} etiqueta={p.estado === "pendiente" ? "En revisión" : undefined} />
            </View>
            <Fila etiqueta="Reserva" valor={p.reserva?.numero ?? "—"} />
            <Fila etiqueta="Cliente" valor={p.reserva?.cliente?.nombre || p.reserva?.clientName || "—"} />
            <Fila etiqueta="Método" valor={p.metodoPago} />
            {p.referencia ? <Fila etiqueta="Referencia" valor={p.referencia} /> : null}
            <Fila etiqueta="Fecha" valor={formatoFecha(p.createdAt)} />
            {p.notas ? <Text style={s.nota}>“{p.notas}”</Text> : null}
            {p.motivoRechazo ? <Text style={s.motivo}>Motivo: {p.motivoRechazo}</Text> : null}
            <Acciones
              acciones={[
                p.comprobantePath && {
                  titulo: "Ver comprobante",
                  cargando: abriendo === p.id,
                  onPress: () => verComprobante(p),
                },
                p.estado === "pendiente" && {
                  titulo: "Confirmar",
                  principal: true,
                  cargando: confirmarPago.isPending && confirmarPago.variables === p.id,
                  onPress: () =>
                    confirmar(
                      "Confirmar pago",
                      `La reserva ${p.reserva?.numero ?? ""} quedará confirmada (pagada).`,
                      () => confirmarPago.mutate(p.id),
                      "Confirmar",
                    ),
                },
                p.estado === "pendiente" && {
                  titulo: "Rechazar",
                  peligro: true,
                  onPress: () => setRechazando(p),
                },
              ]}
            />
          </Card>
        )}
      />
      <MotivoModal
        visible={Boolean(rechazando)}
        titulo="¿Por qué rechazas el pago?"
        cargando={rechazar.isPending}
        onCancelar={() => setRechazando(null)}
        onEnviar={async (motivo) => {
          try {
            await rechazar.mutateAsync({ id: rechazando.id, motivo });
            setRechazando(null);
          } catch {
            // El error ya se mostró en un aviso; el modal queda abierto.
          }
        }}
      />
    </>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  monto: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.foreground },
  nota: { fontSize: fontSize.sm, color: colors.mutedForeground, fontStyle: "italic" },
  motivo: { fontSize: fontSize.sm, color: colors.destructive },
});
