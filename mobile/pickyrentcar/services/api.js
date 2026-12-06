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

// Google por navegador: la app abre esta URL; el API la lleva a Google y al
// terminar vuelve a `redirect` con ?codigo=... (o ?error=...).
export const googleLoginUrl = (reto, redirect) =>
  `${API_URL}/auth/google/movil?reto=${encodeURIComponent(reto)}&redirect=${encodeURIComponent(redirect)}`;

// Recoge la sesión de Google con el verificador secreto de la app.
// Devuelve { status, data }: 200 = sesión, 404 = todavía no termina en Google,
// otro = error (data.error trae el mensaje).
export const canjearVerificadorGoogle = async (verificador) => {
  const res = await fetch(`${API_URL}/auth/google/canjear`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ verificador }),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

// Cambia el código de un solo uso por { token, usuario }.
export const canjearCodigoGoogle = (codigo) => {
  return request("/auth/google/canjear", {
    method: "POST",
    isAuth: false,
    body: { codigo },
  });
};

//Vehicles
export const getVehicles = (filter ={}) => {
  const params = new URLSearchParams();

  if (filter.search) {
    params.append("search", filter.search);
  }

  if (filter.fechaInicio) {
    params.append("fechaInicio", filter.fechaInicio);
  }

  if (filter.fechaFinal) {
    params.append("fechaFin", filter.fechaFinal);
  }

  if (filter.sort) {
    params.append("sort", filter.sort);
  }

  if (filter.categoria) {
    params.append("categoria", filter.categoria);
  }

  if (filter.favoritos === true) {
    params.append("favoritos", true);
  }

  return request(`/catalogo/vehiculos?${params.toString()}`, { method: "GET", isAuth: true });
};

export const getVehiclesId = (id) => {
  return request(`/catalogo/vehiculos/${id}`, { method: "GET", isAuth: true });
};

//Profile
export const getProfile = () => {
  return request("/perfil", { method: "GET", isAuth: true });
};

export const updateProfile = (data) => {
  return request("/perfil", {
    method: "PUT",
    isAuth: true,
    body: {
      nombre: data.nombre,
      telefono: data.telefono,
    },
  });
};

//Bookings

export const getBookings = () => {
  return request("/reservas/mis-reservas", { method: "GET", isAuth: true });
};

export const getVehicleReservations = (vehicleId) => {
  return request(`/vehiculos/${vehicleId}/reservas`, {
    method: "GET",
    isAuth: true,
  });
};

export const createBooking = (form) => {
  return request("/reservas", {
    method: "POST",
    isAuth: true,
    body: {
      vehiculoId: form.vehiculoId || form.vehicleId,
      fechaInicio: form.fechaInicio || form.startDate,
      fechaFin: form.fechaFin || form.endDate,
      notas: form.notas ?? form.notes ?? null,
      ubicacion: form.ubicacion ?? null,
    },
  });
};

export const getBookingById = async (id) => {
  return request(`/reservas/mis-reservas/${id}`, {
    method: "GET",
    isAuth: true,
  });
};

//Payments
export const getMyPayments = () => {
  return request("/pagos/mis-pagos", { method: "GET", isAuth: true });
};

export const reportPayment = (form) => {
  return request("/pagos", {
    method: "POST",
    isAuth: true,
    body: {
      reservationId: form.reservationId,
      metodoPago: form.metodoPago,
      referencia: form.referencia || undefined,
      comprobantePath: form.comprobantePath || undefined,
      notas: form.notas || undefined,
    },
  });
};

export const uploadReceipt = async ({ reservationId, archivo }) => {
  const token = await AsyncStorage.getItem("token");
  const formData = new FormData();
  formData.append("reservationId", reservationId);
  formData.append("archivo", {
    uri: archivo.uri,
    name: archivo.name,
    type: archivo.type,
  });

  let res;
  try {
    res = await fetch(`${API_URL}/archivos/comprobantes`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Error del servidor (${res.status})`);
  }
  return data;
};