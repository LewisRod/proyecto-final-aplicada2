import { getVehicles, getVehicle } from "../../../services/api.js";
import { useQuery } from "@tanstack/react-query";

export default function useVehicle(id) {
    const handleGetVehicles = async () => {
        const data = await getVehicles();
        if (!data) throw new Error("No se pudo obtener los vehículos");
        console.log(data.vehiculos)
        return data.vehiculos;
    };

    const getVehiclesQuery = useQuery({
        queryKey: ["vehicles"],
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
        vehicles: getVehicleQuery.data ?? [],

        isLoadingVehicle: getVehicleQuery.isLoading,
        errorVehicle: getVehicleQuery.error,
        vehicle: getVehicleQuery.data ?? null,
    };
}
