import { Stack } from "expo-router";

export default function ClientStack(){
    return(
        <Stack screenOptions={{headerShown:false}}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="booking" />
            <Stack.Screen name="form" />
            <Stack.Screen name="vehicle" />
        </Stack>
    )
}