import React, { useEffect, useRef, createContext, useState, useContext } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { jwtDecode } from "jwt-decode"
import { login, signup, setUnauthorizedHandler } from "../services/api.js"
import { router } from "expo-router";

export const AuthContext = createContext();

export function AuthProvider({ children }){
    const [isLoading, setIsLoading] = useState(false);
    const [user, setUser] = useState(null);
    const [error, setError] = useState(null);
    const [token, setToken] = useState(null);
    const [isCheckingSession, setIsCheckingSession] = useState(true);
    // Instante hasta el que el servidor nos bloqueó por demasiados intentos (429).
    const [blockedUntil, setBlockedUntil] = useState(null);
    const sessionActive = useRef(false);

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
                return;
            }
            setToken(token);
            setUser(JSON.parse(user));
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
            router.push("/(client)/(tabs)/home");
        } catch (error) {
            handleAuthError(error);
        } finally {
            setIsLoading(false);
        }
    };

    const logout = async () => {
        try {
            sessionActive.current = false;
            await AsyncStorage.multiRemove(["token", "user"]);
            setToken(null);
            setUser(null);
            router.replace("/(auth)/login");
        } catch (error) {
            setError(error.message);
        }
    };

    // El servidor rechazó el token (vencido o cuenta borrada): cerrar sesión.
    useEffect(() => {
        sessionActive.current = Boolean(token);
    }, [token]);

    useEffect(() => {
        setUnauthorizedHandler(() => {
            if (sessionActive.current) logout();
        });
        return () => setUnauthorizedHandler(null);
    }, []);

    return (
        <AuthContext.Provider
            value={{
                token, user, handleSignup, handleLogin, logout, isCheckingSession, isLoading, error, setError, isBlocked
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
