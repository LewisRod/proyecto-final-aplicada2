import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getMyPayments,
  reportPayment,
  uploadReceipt,
} from "../../../services/api";

export function useMyPayments() {
  return useQuery({
    queryKey: ["payments"],
    queryFn: async () => {
      const data = await getMyPayments();
      return Array.isArray(data) ? data : (data?.pagos ?? []);
    },
    staleTime: 0,
    refetchOnMount: "always",
    retry: 0,
  });
}

export function useReportPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      reservationId,
      metodoPago,
      referencia,
      notas,
      archivo,
    }) => {
      let comprobantePath;
      if (archivo) {
        const subida = await uploadReceipt({ reservationId, archivo });
        comprobantePath = subida.path;
      }
      return reportPayment({
        reservationId,
        metodoPago,
        referencia,
        notas,
        comprobantePath,
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({
        queryKey: ["booking", variables.reservationId],
      });
    },
  });
}