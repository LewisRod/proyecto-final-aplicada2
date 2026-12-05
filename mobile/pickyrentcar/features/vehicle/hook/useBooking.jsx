import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createBooking,
  getVehicleReservations,
  getVehiclesId,
  getBookingById,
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

export function useBookingDetail(bookingId) {
  return useQuery({
    queryKey: ["booking", bookingId],
    queryFn: () => getBookingById(bookingId),
    enabled: !!bookingId,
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