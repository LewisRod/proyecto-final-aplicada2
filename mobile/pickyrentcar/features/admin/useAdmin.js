import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAdminPayments,
  getAdminRequests,
  getAdminReservations,
  getAdminVehicles,
} from "../../services/api";
import { avisarError } from "../../components/admin/AdminUI";

// Los datos del panel cambian seguido: siempre frescos al abrir la pestaña.
const fresco = { staleTime: 0, refetchOnMount: "always" };

export const useAdminReservations = () =>
  useQuery({ queryKey: ["admin", "reservas"], queryFn: getAdminReservations, ...fresco });

export const useAdminPayments = () =>
  useQuery({ queryKey: ["admin", "pagos"], queryFn: getAdminPayments, ...fresco });

export const useAdminVehicles = () =>
  useQuery({ queryKey: ["admin", "vehiculos"], queryFn: getAdminVehicles, ...fresco });

export const useAdminRequests = (estado) =>
  useQuery({ queryKey: ["admin", "solicitudes", estado], queryFn: () => getAdminRequests(estado), ...fresco });

/**
 * Acción del panel (aceptar, confirmar, etc.). Al terminar recarga todo el
 * panel, porque una acción cambia varias listas (p. ej. confirmar un pago
 * cambia la reserva). Los errores se muestran en un aviso.
 */
export function useAccionAdmin(fn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
    onError: avisarError,
  });
}
