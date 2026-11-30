import {Redirect} from "expo-router"
import useAuth from "../context/AuthContext"
import { ActivityIndicator } from "react-native";

export default function DefaultScreen(){
    const {isCheckingSession, token} = useAuth();

    if(isCheckingSession){
        return <ActivityIndicator size={30} color={"red"}/>
    }

    if(token)
        return <Redirect href="/(client)/(tabs)/home"/>
    return <Redirect href="/(auth)/login"/>
}