import AsyncStorage from "@react-native-async-storage/async-storage";
const API_URL = process.env.EXPO_PUBLIC_URL_API;

// Lo registra AuthContext: se llama cuando el servidor rechaza el token de una
// petición autenticada (vencido o usuario borrado) para cerrar la sesión.
let onUnauthorized = null;
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export const request = async (path, option = {}) => {
  const { method = "GET", isAuth = true, body, timeoutMs = 15000 } = option;
  let headers = {
    "Content-Type": "application/json",
  };

  if (isAuth) {
    const token = await AsyncStorage.getItem("token");
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  // AbortSignal.timeout no existe en todos los motores de React Native.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      headers,
      method,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      // Sin esto, un servidor caído deja la app esperando indefinidamente.
      signal: controller.signal,
    });
  } catch (error) {
    throw new Error("No se pudo conectar con el servidor.");
  } finally {
    clearTimeout(timer);
  }

  // Un proxy o un error del servidor pueden responder sin JSON.
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && isAuth) onUnauthorized?.();

    const error = new Error(data?.error || `Error del servidor (${res.status})`);
    error.status = res.status;
    if (res.status === 429) {
      // Segundos que faltan para poder reintentar (cabecera Retry-After).
      const espera = Number(res.headers.get("Retry-After"));
      error.retryAfter = Number.isFinite(espera) && espera > 0 ? espera : 60;
    }
    throw error;
  }
  return data;
};

//Authentication
export const login = (form) => {
  return request("/auth/login", {
    method: "POST",
    isAuth: false,
    body: { email: form.email, password: form.password },
  });
};
// Usuario actual según el servidor (rol y datos al día).
export const getSession = () =>
  request("/auth/session", { method: "GET", isAuth: true, timeoutMs: 6000 });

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

//Favorites
export const addFavorite = (vehicleId) =>
  request(`/favoritos/${vehicleId}`, { method: "POST", isAuth: true });

export const removeFavorite = (vehicleId) =>
  request(`/favoritos/${vehicleId}`, { method: "DELETE", isAuth: true });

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
      // undefined no se envía (sin cambios); null quita la foto.
      avatarUrl: data.avatarUrl,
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

//Payments
// Datos bancarios del dueño del vehículo (solo si la reserva está por pagar).
export const getPaymentDetails = (reservationId) =>
  request(`/reservas/mis-reservas/${reservationId}/datos-pago`, { method: "GET", isAuth: true });

// El cliente cancela su reserva (antes de que el pago quede confirmado).
export const cancelMyReservation = (reservationId) =>
  request(`/reservas/mis-reservas/${reservationId}/cancelar`, { method: "PUT", isAuth: true });

// Cambia o crea la contraseña de la sesión → { mensaje, token }.
// `actual` solo se pide si la cuenta ya tiene una.
export const changePassword = ({ actual, nueva }) =>
  request("/auth/password", { method: "PUT", isAuth: true, body: { actual, nueva } });

// Envía al correo un código de 6 dígitos para restablecer la contraseña.
export const requestPasswordReset = (email) =>
  request("/auth/recuperar", { method: "POST", isAuth: false, body: { email } });

// Guarda la contraseña nueva con el código que llegó por correo.
export const resetPassword = ({ email, codigo, nueva }) =>
  request("/auth/restablecer", { method: "POST", isAuth: false, body: { email, codigo, nueva } });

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

// Sube un FormData con archivos del teléfono ({ uri, name, type }).
// Con XMLHttpRequest y no con fetch: en Expo SDK 58 el fetch global es
// expo/fetch, que no admite archivos { uri, name, type } en FormData (falla
// antes de enviar). XHR de React Native sí los lee del teléfono.
const subirFormulario = async (path, form) => {
  const token = await AsyncStorage.getItem("token");

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}${path}`);
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.timeout = 60000;
    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data);
      if (xhr.status === 401) onUnauthorized?.();
      const error = new Error(data?.error || `Error del servidor (${xhr.status})`);
      error.status = xhr.status;
      reject(error);
    };
    xhr.onerror = () => reject(new Error("No se pudo conectar con el servidor."));
    xhr.ontimeout = () => reject(new Error("La subida tardó demasiado. Inténtalo de nuevo."));
    // Sin Content-Type: XHR pone el boundary del multipart.
    xhr.send(form);
  });
};

// Sube el comprobante de una transferencia (multipart) → { path }.
export const uploadReceipt = ({ reservationId, archivo }) => {
  const form = new FormData();
  form.append("reservationId", reservationId);
  form.append("archivo", { uri: archivo.uri, name: archivo.name, type: archivo.type });
  return subirFormulario("/archivos/comprobantes", form);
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
// Solo en mantenimiento y sin renta ni reservas por venir. Con historial se conserva (soft delete).
export const deleteVehicle = (id) => request(`/vehiculos/${id}`, { method: "DELETE", isAuth: true });

// Cliente: su solicitud para ser administrador (publicar su flota).
export const getMyAdminRequest = () => request("/solicitudes-admin/mia", { method: "GET", isAuth: true });
export const createAdminRequest = (data) =>
  request("/solicitudes-admin", { method: "POST", isAuth: true, body: data });

// Superadmin: solicitudes para ser administrador.
export const getAdminRequests = (estado = "pendiente") =>
  request(`/superadmin/solicitudes?estado=${estado}`, { method: "GET", isAuth: true });
export const approveAdminRequest = (id) => put(`/superadmin/solicitudes/${id}/aprobar`);
export const rejectAdminRequest = (id, motivo) => put(`/superadmin/solicitudes/${id}/rechazar`, { motivo });

// Datos del negocio del admin: nombre de su empresa (sale en el catálogo) y cuenta bancaria.
export const getBusinessDetails = () => request("/cuenta/banco", { method: "GET", isAuth: true });
// Solo cambia los campos enviados; null borra el campo.
export const updateBusinessDetails = (data) =>
  request("/cuenta/banco", { method: "PUT", isAuth: true, body: data });

// Datos actuales de la cuenta (cualquier rol): nombre, foto, etc.
export const getCurrentAccount = () => request("/auth/session", { method: "GET", isAuth: true });

// Edita la cuenta propia (cualquier rol): { nombre, telefono, avatarUrl }.
export const updateAccount = (data) => request("/cuenta", { method: "PUT", isAuth: true, body: data });

// Sube una foto de perfil (multipart, campo "archivo") → { url }.
export const uploadAvatar = ({ uri, mimeType, fileName }) => {
  const tipo = mimeType || "image/jpeg";
  const form = new FormData();
  form.append("archivo", { uri, type: tipo, name: fileName || `avatar.${tipo.split("/")[1] || "jpg"}` });
  return subirFormulario("/archivos/avatar", form);
};

// Borra del almacenamiento una foto de perfil anterior (solo propias).
export const deleteAvatar = (url) =>
  request("/archivos/avatar", { method: "DELETE", isAuth: true, body: { url } });
