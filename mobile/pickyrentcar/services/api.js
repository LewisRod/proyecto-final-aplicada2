import AsyncStorage from "@react-native-async-storage/async-storage"
const API_URL = process.env.EXPO_PUBLIC_URL_API

export const request =async(path, option={})=>{
    const {method = "GET", isAuth=true, body} = option;
    console.log(API_URL)
    let headers={
        "Content-Type": "application/json"
    }

    if(isAuth){
        const token = await AsyncStorage.getItem("token");
        if (token) {
            headers.Authorization = `Bearer ${token}`
        }
    }

    try {
        const res = await fetch(`${API_URL}${path}`,{
            headers,
            method,
            body: body ? JSON.stringify(body) : undefined
        })

        const data = await res.json();
        return data;
    } catch (error) {
        throw new Error(error.message || "No se pudo conectar con el servidor");
    }
}

//Authentication

export const login=(form)=>{
    return request("/auth/login", {method: "POST", isAuth:false, body:{email: form.email, password: form.password}})
}

export const signup=(form)=>{
    return request("/auth/registro", {method: "POST", isAuth:false, body:{name: form.name, email: form.email, password: form.password}})
}

