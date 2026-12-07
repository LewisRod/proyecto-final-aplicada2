import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { addFavorite, removeFavorite } from "../../../services/api.js";

// Estado de favorito de un vehículo con actualización optimista: el corazón
// cambia al instante y vuelve atrás si el servidor rechaza la petición.
export default function useFavorite(vehicleId, initial = false) {
  const queryClient = useQueryClient();
  // null = sin cambio local: se muestra el valor que trae el servidor.
  const [override, setOverride] = useState(null);
  const [pending, setPending] = useState(false);
  const isFavorite = override ?? !!initial;

  const toggle = async () => {
    if (!vehicleId || pending) return;
    const next = !isFavorite;
    setOverride(next);
    setPending(true);
    try {
      await (next ? addFavorite(vehicleId) : removeFavorite(vehicleId));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["vehicles"] }),
        queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] }),
      ]);
      setOverride(null);
    } catch (error) {
      // 409 al agregar / 404 al quitar: el servidor ya estaba en ese estado.
      if (error.status === 409 || error.status === 404) return;
      setOverride(null);
    } finally {
      setPending(false);
    }
  };

  return { isFavorite, toggle };
}
