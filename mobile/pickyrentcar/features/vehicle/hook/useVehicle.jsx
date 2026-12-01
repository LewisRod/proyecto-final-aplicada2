import { getVehicles, getVehicle } from "../../../services/api.js";
import { useQuery } from "@tanstack/react-query";

export default function useVehicle(id) {
    const handleGetVehicles = async () => {
        const data = await getVehicles();
        if (!data) throw new Error("No se pudo obtener los vehículos");
        return data;
    };

    const getVehiclesQuery = useQuery({
        queryKey: ["vehicles"],
        queryFn: handleGetVehicles,
    });

    const handleGetVehicle = async () => {
        const data = await getVehicle(id);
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
        vehicles: Array.isArray(getVehiclesQuery.data)
            ? getVehiclesQuery.data
            : (getVehiclesQuery.data?.vehiculos ?? []),

        isLoadingVehicle: getVehicleQuery.isLoading,
        errorVehicle: getVehicleQuery.error,
        vehicle: getVehicleQuery.data ?? null,
    };
}

export default function useVehicle(id) {
    const handleGetVehicles = async () => {
        const data = await getVehicles();
        if (!data) throw new Error("No se pudo obtener los vehículos");
        return data;
    };

    const getVehiclesQuery = useQuery({
        queryKey: ["vehicles"],
        queryFn: handleGetVehicles,
    });

    const handleGetVehicle = async () => {
        const data = await getVehicle(id);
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
        vehicles: Array.isArray(getVehiclesQuery.data)
            ? getVehiclesQuery.data
            : (getVehiclesQuery.data?.vehiculos ?? []),

        isLoadingVehicle: getVehicleQuery.isLoading,
        errorVehicle: getVehicleQuery.error,
        vehicle: getVehicleQuery.data ?? null,
    };
}