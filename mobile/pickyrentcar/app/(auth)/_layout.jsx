import { Stack } from "expo-router";

export default function Login(){
    return(
        <Stack screenOptions={{headerShown: false}}>
            <Stack.Screen name="login" />
            <Stack.Screen name="signup" />
        </Stack>
    )
}