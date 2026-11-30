import React, { useEffect, createContext, useState, useContext } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { jwtDecode } from "jwt-decode"
import {login, signup} from "../services/api.js"
import { router } from "expo-router";

export const AuthContext = createContext();

export function AuthProvider({ children }){
    const [isLoading, setIsLoading] = useState(false);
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
            if(!data.token || !data.user){
                setError(data.error);
                return;
            }
            await saveToken(data.token, data.user);
            router.push("/(client)/(tabs)/home");
        } catch (error) {
            setError(error.message);
            throw error;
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
            throw error;
        } finally {
            setIsLoading(false);
        }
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
                token, user, handleSignup, handleLogin, logout, isCheckingSession, isLoading, error, setError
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
