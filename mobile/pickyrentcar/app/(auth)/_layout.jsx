import { Stack } from "expo-router";

export default function Login(){
    return(
        <Stack screenOptions={{headerShown: false}}>
            <Stack.Screen name="login" options={{animation:"fade"}} />
            <Stack.Screen name="signup" options={{animation:"fade"}} />
            <Stack.Screen name="recuperar" options={{animation:"fade"}} />
        </Stack>
    )
}