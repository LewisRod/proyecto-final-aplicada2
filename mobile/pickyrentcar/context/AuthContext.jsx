import React, { useEffect, createContext, useState, useContext } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { jwtDecode } from "jwt-decode"
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import {login, signup, googleLoginUrl, canjearVerificadorGoogle} from "../services/api.js"
import { router } from "expo-router";

export const AuthContext = createContext();

export function AuthProvider({ children }){
    const [isLoading, setIsLoading] = useState(false);
    const [isGoogleLoading, setIsGoogleLoading] = useState(false);
    const [user, setUser] = useState(null);
    const [error, setError] = useState(null);
    const [token, setToken] = useState(null);
    const [isCheckingSession, setIsCheckingSession] = useState(true);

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
                await AsyncStorage.removeItem("token");
                return;
            }
            setToken(token);
            setUser(JSON.parse(user));
        } catch (error) {
            await AsyncStorage.removeItem("token");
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
            router.push("/(client)/(tabs)/home");
        } catch (error) {
            setError(error.message);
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
            router.push("/(client)/(tabs)/home");
        } catch (error) {
            setError(error.message);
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

            const redirect = Linking.createURL("auth/google");
            const result = await WebBrowser.openAuthSessionAsync(googleLoginUrl(reto, redirect), redirect);

            // Si el enlace de regreso sí abrió la app, puede traer un error.
            if (result.type === "success") {
                const { queryParams } = Linking.parse(result.url);
                if (queryParams?.error) {
                    setError(String(queryParams.error));
                    return;
                }
            }

            // Recoger la sesión con el verificador (unos intentos, por si el
            // API todavía está terminando con Google).
            for (let intento = 0; intento < 4; intento++) {
                const { status, data } = await canjearVerificadorGoogle(verificador);
                if (status === 200 && data.token && data.usuario) {
                    await saveToken(data.token, data.usuario);
                    router.replace("/(client)/(tabs)/home");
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
            setError(error.message);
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

    const logout = async () => {
        try {
            await AsyncStorage.removeItem("token");
            await AsyncStorage.removeItem("user");
            setToken(null);
            setUser(null);
            router.replace("/(auth)/login");
        } catch (error) {
            setError(error.message);
        }
    };

    return (
        <AuthContext.Provider
            value={{
                token, user, handleSignup, handleLogin, handleGoogle, logout, updateUser, isCheckingSession, isLoading, isGoogleLoading, error, setError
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
