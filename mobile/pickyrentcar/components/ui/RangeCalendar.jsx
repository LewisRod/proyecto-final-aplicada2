import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { theme } from "../../constants/Theme";

const { colors, status } = theme;
const DIAS = ["lu", "ma", "mi", "ju", "vi", "sá", "do"];
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const sinHora = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const mismoDia = (a, b) => a && b && sinHora(a).getTime() === sinHora(b).getTime();
const clave = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** true si algún día entre a y b (ambos incluidos) está ocupado. */
export const rangoChoca = (a, b, ocupadas) => {
  if (!a || !b || !ocupadas?.size) return false;
  for (let d = sinHora(a); d <= sinHora(b); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    if (ocupadas.has(clave(d))) return true;
  }
  return false;
};

// ocupadas: Set de "YYYY-MM-DD" que ya tienen reserva (no se pueden elegir).
export default function RangeCalendar({ startDate, endDate, onChangeRange, minDate = new Date(), ocupadas }) {
  const hoy = sinHora(minDate);
  const [mes, setMes] = useState(new Date((startDate || hoy).getFullYear(), (startDate || hoy).getMonth(), 1));

  const anio = mes.getFullYear();
  const numMes = mes.getMonth();
  const primerDia = (new Date(anio, numMes, 1).getDay() + 6) % 7;
  const totalDias = new Date(anio, numMes + 1, 0).getDate();
  const totalCeldas = Math.ceil((primerDia + totalDias) / 7) * 7;

  const celdas = Array.from({ length: totalCeldas }, (_, i) => {
    const fecha = new Date(anio, numMes, i - primerDia + 1);
    return { fecha, otroMes: fecha.getMonth() !== numMes };
  });

  const inicio = startDate ? sinHora(startDate) : null;
  const fin = endDate ? sinHora(endDate) : null;
  const hayRango = Boolean(inicio && fin && fin > inicio);

  const tocarDia = (fecha) => {
    if (fecha < hoy || ocupadas?.has(clave(fecha))) return;
    // Un rango que cruza días ocupados no vale: se empieza uno nuevo.
    if (!inicio || fin || fecha <= inicio || rangoChoca(inicio, fecha, ocupadas)) {
      onChangeRange({ startDate: fecha, endDate: null });
    } else {
      onChangeRange({ startDate: inicio, endDate: fecha });
    }
  };

  return (
    <View style={s.card}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => setMes(new Date(anio, numMes - 1, 1))} style={s.nav}>
          <MaterialIcons name="chevron-left" size={22} color={colors.slate900} />
        </TouchableOpacity>
        <Text style={s.mes}>
          {MESES[numMes]} {anio}
        </Text>
        <TouchableOpacity onPress={() => setMes(new Date(anio, numMes + 1, 1))} style={s.nav}>
          <MaterialIcons name="chevron-right" size={22} color={colors.slate900} />
        </TouchableOpacity>
      </View>

      <View style={s.row}>
        {DIAS.map((d) => (
          <Text key={d} style={s.diaSemana}>{d}</Text>
        ))}
      </View>

      <View style={s.grid}>
        {celdas.map(({ fecha, otroMes }) => {
          const pasado = fecha < hoy;
          const ocupado = !pasado && Boolean(ocupadas?.has(clave(fecha)));
          const esInicio = mismoDia(fecha, inicio);
          const esFin = mismoDia(fecha, fin);
          const enMedio = hayRango && fecha > inicio && fecha < fin;

          return (
            <TouchableOpacity
              key={fecha.getTime()}
              style={s.cell}
              disabled={pasado || ocupado}
              onPress={() => tocarDia(fecha)}
              accessibilityState={{ disabled: pasado || ocupado }}
              accessibilityLabel={ocupado ? `${fecha.getDate()} de ${MESES[fecha.getMonth()]}, no disponible` : undefined}
            >
              {(enMedio || (hayRango && (esInicio || esFin))) && (
                <View style={[s.rango, esInicio && s.rangoDer, esFin && s.rangoIzq]} />
              )}
              <View style={[s.circulo, ocupado && s.ocupado, (esInicio || esFin) && s.activo, esFin && s.bordeFin]}>
                <Text style={[s.num, otroMes && s.otroMes, pasado && s.pasado, ocupado && s.numOcupado, (esInicio || esFin) && s.numActivo]}>
                  {fecha.getDate()}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {ocupadas?.size > 0 && (
        <View style={s.leyenda}>
          <View style={[s.leyendaMuestra, s.ocupado]} />
          <Text style={s.leyendaTexto}>Ya reservado, no disponible</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  nav: { padding: 6 },
  mes: { fontSize: 16, fontWeight: "700", color: colors.slate900 },
  row: { flexDirection: "row", marginBottom: 8 },
  diaSemana: { width: "14.285%", textAlign: "center", fontSize: 13, color: "#64748b" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "14.285%", height: 44, alignItems: "center", justifyContent: "center" },
  rango: { position: "absolute", left: 0, right: 0, height: 38, backgroundColor: "#f1f5f9" },
  rangoDer: { left: "50%" },
  rangoIzq: { right: "50%" },
  circulo: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  activo: { backgroundColor: "#0f172a" },
  bordeFin: { width: 42, height: 42, borderRadius: 21, borderWidth: 3, borderColor: "#7dd3fc" },
  num: { fontSize: 14, color: colors.slate900 },
  otroMes: { color: "#64748b" },
  pasado: { color: "#e2e8f0" },
  numActivo: { color: colors.white, fontWeight: "700" },
  ocupado: { backgroundColor: status.fechaReservada.bg },
  numOcupado: { color: status.fechaReservada.text, textDecorationLine: "line-through" },
  leyenda: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, paddingHorizontal: 4 },
  leyendaMuestra: { width: 14, height: 14, borderRadius: 7 },
  leyendaTexto: { fontSize: 12, color: colors.mutedForeground },
});