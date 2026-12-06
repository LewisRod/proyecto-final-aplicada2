import { Stack } from "expo-router";

export default function ClientStack() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="booking/[id]/index" />
      <Stack.Screen name="form/index" />
      <Stack.Screen name="payment/index" />
      <Stack.Screen name="payment/[id]/index" />
      <Stack.Screen name="vehicle/[id]/index" />
    </Stack>
  );
}