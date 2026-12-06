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
// Solo se envía el reto (hash del verificador): sin dirección de regreso,
// porque en Expo Go el enlace a la app no funciona y el intento de abrirlo
// cortaba el flujo. Al cerrar la pestaña, la app recoge la sesión.
export const googleLoginUrl = (reto) =>
  `${API_URL}/auth/google/movil?reto=${encodeURIComponent(reto)}`;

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
  return request(`/catalogo/vehiculos/${vehicleId}/reservas`, {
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
// ---------------------------------------------------------------------------
// Administrador (rol admin o superadmin)
// ---------------------------------------------------------------------------
const put = (path, body) => request(path, { method: "PUT", isAuth: true, body });

export const getAdminReservations = () => request("/reservas", { method: "GET", isAuth: true });
export const acceptReservation = (id) => put(`/reservas/${id}/aceptar`);
export const cancelReservationAdmin = (id) => put(`/reservas/${id}/cancelar`);
export const deliverReservation = (id) => put(`/reservas/${id}/entregar`);
export const finishReservation = (id) => put(`/reservas/${id}/finalizar`);

export const getAdminPayments = () => request("/pagos", { method: "GET", isAuth: true });
export const confirmPayment = (id) => put(`/pagos/${id}/confirmar`);
export const rejectPayment = (id, motivoRechazo) => put(`/pagos/${id}/rechazar`, { motivoRechazo });
// URL firmada (10 min) para ver el comprobante privado.
export const getReceiptUrl = (path) =>
  request(`/archivos/comprobantes/url?path=${encodeURIComponent(path)}`, { method: "GET", isAuth: true });

export const getAdminVehicles = () => request("/vehiculos", { method: "GET", isAuth: true });
export const updateVehicleStatus = (id, status) => put(`/vehiculos/${id}`, { status });

// Superadmin: solicitudes para ser administrador.
export const getAdminRequests = (estado = "pendiente") =>
  request(`/superadmin/solicitudes?estado=${estado}`, { method: "GET", isAuth: true });
export const approveAdminRequest = (id) => put(`/superadmin/solicitudes/${id}/aprobar`);
export const rejectAdminRequest = (id, motivo) => put(`/superadmin/solicitudes/${id}/rechazar`, { motivo });

// Datos actuales de la cuenta (cualquier rol): nombre, foto, etc.
export const getCurrentAccount = () => request("/auth/session", { method: "GET", isAuth: true });

// Edita la cuenta propia (cualquier rol): { nombre, telefono, avatarUrl }.
export const updateAccount = (data) => request("/cuenta", { method: "PUT", isAuth: true, body: data });

// Sube una foto de perfil (multipart, campo "archivo") → { url }.
export const uploadAvatar = async ({ uri, mimeType, fileName }) => {
  const token = await AsyncStorage.getItem("token");
  const tipo = mimeType || "image/jpeg";
  const form = new FormData();
  form.append("archivo", { uri, type: tipo, name: fileName || `avatar.${tipo.split("/")[1] || "jpg"}` });
  let res;
  try {
    // Sin Content-Type: fetch pone el boundary del multipart.
    res = await fetch(`${API_URL}/archivos/avatar`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Error del servidor (${res.status})`);
  return data;
};

// Borra del almacenamiento una foto de perfil anterior (solo propias).
export const deleteAvatar = (url) =>
  request("/archivos/avatar", { method: "DELETE", isAuth: true, body: { url } });
