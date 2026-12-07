import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createBooking,
  getVehicleReservations,
  getVehiclesId,
  getBookingById,
  getBookings,
} from "../../../services/api";

export function useVehicleDetail(vehicleId) {
  return useQuery({
    queryKey: ["vehicle", vehicleId],
    queryFn: () => getVehiclesId(vehicleId),
    enabled: !!vehicleId,
  });
}

export function useVehicleBookedDates(vehicleId) {
  return useQuery({
    queryKey: ["vehicle-reservations", vehicleId],
    queryFn: () => getVehicleReservations(vehicleId),
    enabled: !!vehicleId,
    retry: 0,
  });
}
export function useMyBookings() {
  return useQuery({
    queryKey: ["bookings"],
    queryFn: async () => {
      const data = await getBookings();
      return Array.isArray(data) ? data : (data?.reservas ?? []);
    },
    staleTime: 0,
    refetchOnMount: "always",
  });
}

export function useBookingDetail(bookingId) {
  return useQuery({
    queryKey: ["booking", bookingId],
    queryFn: () => getBookingById(bookingId),
    enabled: !!bookingId,
    // El estado cambia desde el panel del admin: siempre el dato fresco.
    staleTime: 0,
    refetchOnMount: "always",
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createBooking,
    onSuccess: (_, variables) => {
      const id = variables?.vehiculoId || variables?.vehicleId;
      ["vehicles", "bookings", ["vehicle-reservations", id]].forEach((queryKey) => {
        queryClient.invalidateQueries({
          queryKey: Array.isArray(queryKey) ? queryKey : [queryKey],
        });
      });
    },
  });
}