import { SafeAreaView } from "react-native-safe-area-context";
import {Button, Pressable, Text} from "react-native"
import useAuth from "../../../context/AuthContext"
export default function Home(){
    const {logout} = useAuth();
    return(
        <SafeAreaView>
            <Text style={{color:"red"}}>klk</Text>
            <Pressable onPress={logout} style={{padding:40, backgroundColor: "red"}}>
                <Text>Sal</Text>
            </Pressable>
        </SafeAreaView>
    )
}