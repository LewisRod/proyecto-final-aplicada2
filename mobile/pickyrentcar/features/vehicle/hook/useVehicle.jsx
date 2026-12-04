import { getVehicles, getVehiclesId } from "../../../services/api.js";
import { useQuery } from "@tanstack/react-query";

export default function useVehicle(id = null, filter={}) {
    const handleGetVehicles = async () => {
        const data = await getVehicles(filter);
        if (!data) throw new Error("No se pudo obtener los vehículos");
        return Array.isArray(data) ? data : (data.vehiculos ?? []);
    };

    const getVehiclesQuery = useQuery({
        queryKey: ["vehicles", filter],
        queryFn: handleGetVehicles,
        staleTime: 0,
        refetchOnMount: "always",
    });

    const handleGetVehicle = async () => {
        const data = await getVehiclesId(id);
        if (!data) throw new Error("Vehículo no encontrado");
        return data;
    };

    const getVehicleQuery = useQuery({
        queryKey: ["vehicle", id],
        queryFn: handleGetVehicle,
        enabled: !!id,
    });

    return {
        isLoadingVehicles: getVehiclesQuery.isLoading,
        errorVehicles: getVehiclesQuery.error,
        vehicles: getVehiclesQuery.data ?? [],

        isLoadingVehicle: getVehicleQuery.isLoading,
        errorVehicle: getVehicleQuery.error,
        vehicle: getVehicleQuery.data ?? null,
    };
}