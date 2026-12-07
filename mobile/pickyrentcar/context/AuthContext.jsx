import React, { useEffect, useRef, createContext, useState, useContext, useCallback } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { jwtDecode } from "jwt-decode"
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { login, signup, getSession, googleLoginUrl, canjearVerificadorGoogle, setUnauthorizedHandler } from "../services/api.js"
import { router } from "expo-router";
import { rutaInicio } from "../utils/roles.js";
import { queryClient } from "./QueryContext";

const MENSAJE_SESION_VENCIDA = "Tu sesión venció. Inicia sesión de nuevo.";

export const AuthContext = createContext();

export function AuthProvider({ children }){
    const [isLoading, setIsLoading] = useState(false);
    const [isGoogleLoading, setIsGoogleLoading] = useState(false);
    const [user, setUser] = useState(null);
    const [error, setError] = useState(null);
    const [token, setToken] = useState(null);
    const [isCheckingSession, setIsCheckingSession] = useState(true);
    // Instante hasta el que el servidor nos bloqueó por demasiados intentos (429).
    const [blockedUntil, setBlockedUntil] = useState(null);
    // Aviso en el login cuando la sesión se cerró sola (token vencido o rechazado).
    const [sessionNotice, setSessionNotice] = useState(null);
    const sessionActive = useRef(false);
    const userRef = useRef(null);

    const isBlocked = blockedUntil !== null;

    useEffect(() => {
        if (blockedUntil === null) return;
        const timer = setTimeout(
            () => setBlockedUntil(null),
            Math.max(0, blockedUntil - Date.now()),
        );
        return () => clearTimeout(timer);
    }, [blockedUntil]);

    // Guarda el mensaje y, si es un 429, bloquea los botones hasta que pase la espera.
    const handleAuthError = (error) => {
        setError(error.message);
        if (error.status === 429 && error.retryAfter) {
            setBlockedUntil(Date.now() + error.retryAfter * 1000);
        }
    };

    const verifyToken = async () => {
        try {
            setError(null);
            setIsCheckingSession(true);
            const token = await AsyncStorage.getItem("token");
            const user = await AsyncStorage.getItem("user");
            if (!token || !user)
                return;
            const decodeToken = jwtDecode(token);
            if (!decodeToken.exp || decodeToken.exp * 1000 < Date.now()) {
                await AsyncStorage.multiRemove(["token", "user"]);
                setSessionNotice(MENSAJE_SESION_VENCIDA);
                return;
            }
            try {
                // Rol y datos al día: el guardado en el teléfono puede estar viejo.
                const { usuario } = await getSession();
                await AsyncStorage.setItem("user", JSON.stringify(usuario));
                setToken(token);
                setUser(usuario);
            } catch (sessionError) {
                if (sessionError.status === 401) {
                    // El servidor ya no acepta el token (contraseña cambiada, cuenta borrada).
                    await AsyncStorage.multiRemove(["token", "user"]);
                    setSessionNotice(MENSAJE_SESION_VENCIDA);
                    return;
                }
                // Sin conexión u otro fallo: seguir con los datos guardados.
                setToken(token);
                setUser(JSON.parse(user));
            }
        } catch (error) {
            await AsyncStorage.multiRemove(["token", "user"]);
            setToken(null);
            setUser(null);
            setError(error.message);
        } finally {
            setIsCheckingSession(false);
        }
    };

    useEffect(() => {
        verifyToken();
    }, []);

    const saveToken = async (newToken, newUser) => {
        try {
            if (!newToken || !newUser) return;
            // Nada de la sesión anterior (reservas, favoritos) debe verse en la nueva.
            queryClient.clear();
            setSessionNotice(null);
            await AsyncStorage.setItem("token", newToken);
            await AsyncStorage.setItem("user", JSON.stringify(newUser));
            setToken(newToken);
            setUser(newUser);
        } catch (error) {
            setError(error.message);
            throw error;
        }
    };

    const handleSignup = async (form) => {
        try {
            setIsLoading(true);
            setError(null);
            const data = await signup(form);
            if(!data.token || !data.usuario){
                setError(data.error);
                return;
            }
            await saveToken(data.token, data.usuario);
            router.replace(rutaInicio(data.usuario));
        } catch (error) {
            handleAuthError(error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleLogin = async (form) => {
        try {
            setIsLoading(true);
            setError(null);
            const data = await login(form);
            if(!data.token || !data.usuario){
                setError(data.error);
                return;
            }
            await saveToken(data.token, data.usuario);
            router.replace(rutaInicio(data.usuario));
        } catch (error) {
            handleAuthError(error);
        } finally {
            setIsLoading(false);
        }
    };

    // Inicia sesión (o registra) con Google por el navegador. Funciona en
    // Expo Go: la app abre el API, el API lleva a Google y al terminar vuelve
    // a la app con un código de un solo uso que se cambia por el JWT.
    const handleGoogle = async () => {
        try {
            setIsGoogleLoading(true);
            setError(null);
            // Verificador secreto: solo la app lo conoce. Al navegador solo va
            // su hash (reto); con el verificador la app recoge la sesión, así
            // no dependemos de que el enlace de regreso abra la app (en Expo
            // Go no es fiable).
            const verificador = Array.from(Crypto.getRandomBytes(32), (b) =>
                b.toString(16).padStart(2, "0")
            ).join("");
            const reto = (
                await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verificador, {
                    encoding: Crypto.CryptoEncoding.BASE64,
                })
            ).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

            // Se espera a que el usuario cierre la pestaña de Google (en
            // Android, cuando la app vuelve a primer plano).
            await WebBrowser.openAuthSessionAsync(googleLoginUrl(reto), Linking.createURL("auth/google"));

            // Recoger la sesión con el verificador (unos intentos, por si el
            // API todavía está terminando con Google).
            for (let intento = 0; intento < 4; intento++) {
                const { status, data } = await canjearVerificadorGoogle(verificador);
                if (status === 200 && data.token && data.usuario) {
                    await saveToken(data.token, data.usuario);
                    router.replace(rutaInicio(data.usuario));
                    return;
                }
                if (status !== 404) {
                    setError(data.error || "No se pudo iniciar sesión con Google.");
                    return;
                }
                await new Promise((resolve) => setTimeout(resolve, 1000));
            }
            // Sigue pendiente: el usuario cerró Google sin terminar. Sin error.
        } catch (error) {
            handleAuthError(error);
        } finally {
            setIsGoogleLoading(false);
        }
    };

    // Mezcla cambios (p. ej. el nombre tras editar el perfil) en el usuario de
    // la sesión, en memoria y en AsyncStorage.
    const updateUser = async (cambios) => {
        if (!user) return;
        const nuevo = { ...user, ...cambios };
        setUser(nuevo);
        await AsyncStorage.setItem("user", JSON.stringify(nuevo));
    };

    // Cambiar la contraseña invalida los tokens anteriores: el API devuelve uno
    // nuevo para que esta sesión siga abierta.
    const updateToken = async (newToken) => {
        if (!newToken) return;
        await AsyncStorage.setItem("token", newToken);
        setToken(newToken);
    };

    // Vuelve a pedir la cuenta al API: el rol o los datos pueden cambiar con la
    // app abierta (solicitud de admin aprobada, edición desde la web). Si cambia
    // el rol, los layouts de (client) y (admin) redirigen solos.
    const refreshSession = useCallback(async () => {
        if (!sessionActive.current) return;
        try {
            const tokenAntes = await AsyncStorage.getItem("token");
            const { usuario } = await getSession();
            // Si mientras tanto se cerró o cambió la sesión, la respuesta no vale.
            const tokenAhora = await AsyncStorage.getItem("token");
            if (!sessionActive.current || tokenAhora !== tokenAntes) return;

            const anterior = userRef.current;
            const nuevo = { ...anterior, ...usuario };
            // Lo guardado para el rol anterior ya no sirve.
            if (anterior?.rol !== nuevo.rol) queryClient.clear();
            setUser(nuevo);
            await AsyncStorage.setItem("user", JSON.stringify(nuevo));
        } catch {
            // Sin conexión se sigue con lo guardado; un 401 ya cierra la sesión.
        }
    }, []);

    const closeSession = async (notice = null) => {
        try {
            sessionActive.current = false;
            await AsyncStorage.multiRemove(["token", "user"]);
            queryClient.clear();
            setToken(null);
            setUser(null);
            setSessionNotice(notice);
            router.replace("/(auth)/login");
        } catch (error) {
            setError(error.message);
        }
    };

    // Sin parámetros a propósito: se usa directo como onPress.
    const logout = () => closeSession(null);

    // El servidor rechazó el token (vencido o cuenta borrada): cerrar sesión.
    useEffect(() => {
        sessionActive.current = Boolean(token);
    }, [token]);

    useEffect(() => {
        userRef.current = user;
    }, [user]);

    // Al volver a la app desde segundo plano.
    useEffect(() => {
        const suscripcion = AppState.addEventListener("change", (estado) => {
            if (estado === "active") refreshSession();
        });
        return () => suscripcion.remove();
    }, [refreshSession]);

    useEffect(() => {
        setUnauthorizedHandler(() => {
            if (sessionActive.current) closeSession(MENSAJE_SESION_VENCIDA);
        });
        return () => setUnauthorizedHandler(null);
    }, []);

    return (
        <AuthContext.Provider
            value={{
                token, user, handleSignup, handleLogin, handleGoogle, logout, updateUser, updateToken, refreshSession, isCheckingSession, isLoading, isGoogleLoading, error, setError, isBlocked, sessionNotice
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export default function useAuth(){
    const context = useContext(AuthContext);
    return context;
}
