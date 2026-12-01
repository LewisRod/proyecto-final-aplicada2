import AsyncStorage from "@react-native-async-storage/async-storage";
const API_URL = process.env.EXPO_PUBLIC_URL_API;

export const request = async (path, option = {}) => {
  const { method = "GET", isAuth = true, body } = option;
  console.log(API_URL);
  let headers = {
    "Content-Type": "application/json",
  };

  if (isAuth) {
    const token = await AsyncStorage.getItem("token");
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers,
      method,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.error || `Error del servidor (${res.status})`);
    }
    return data;
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("No se pudo conectar con el servidor.");
    }
    throw error;
  }
};

//Authentication
export const login = (form) => {
  return request("/auth/login", {
    method: "POST",
    isAuth: false,
    body: { email: form.email, password: form.password },
  });
};
export const signup = (form) => {
  return request("/auth/register", {
    method: "POST",
    isAuth: false,
    body: { nombre: form.nombre, email: form.email, password: form.password },
  });
};

//Vehicles
export const getVehicles = () => {
  return request("/vehiculos", { method: "GET", isAuth: true });
};

export const getVehiclesId = (id) => {
  return request(`/vehiculos/${id}`, { method: "GET", isAuth: true });
};

export const getVehicle = getVehiclesId;

export const createVehicles = (form) => {
  return request("/vehiculos", {
    method: "POST",
    isAuth: true,
    body: {
      plate: form.plate,
      brand: form.brand,
      model: form.model,
      nombre: form.nombre,
      color: form.color,
      transmission: form.transmission,
      fuelType: form.fuelType,
      category: form.category,
      year: form.year,
      seats: form.seats,
      dailyPrice: form.dailyPrice,
      status: form.status,
      notes: form.notes,
      imageUrls: form.imageUrls,
    },
  });
};

export const updateVehicles = (id, form) => {
  return request(`/vehiculos/${id}`, {
    method: "PUT",
    isAuth: true,
    body: {
      plate: form.plate,
      brand: form.brand,
      model: form.model,
      nombre: form.nombre,
      color: form.color,
      transmission: form.transmission,
      fuelType: form.fuelType,
      category: form.category,
      year: form.year,
      seats: form.seats,
      dailyPrice: form.dailyPrice,
      status: form.status,
      notes: form.notes,
      imageUrls: form.imageUrls,
    },
  });
};

export const deleteVehicles = (id) => {
  return request(`/vehiculos/${id}`, { method: "DELETE", isAuth: true });
};

//Profile

//Bookings
