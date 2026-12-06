import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Tabs } from "expo-router";
import { theme } from "../../../constants/Theme.js";
import useAuth from "../../../context/AuthContext";
import { esSuperadmin } from "../../../utils/roles.js";

const activeColor = theme.colors.sidebarPrimary;
const inactiveColor = theme.colors.mutedForeground;

const icono = (name) => ({ size, focused }) => (
  <MaterialIcons name={name} size={size} color={focused ? activeColor : inactiveColor} />
);

export default function AdminTabs() {
  const { user } = useAuth();
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: inactiveColor,
        tabBarStyle: {
          backgroundColor: theme.colors.black,
          borderTopColor: theme.colors.sidebarBorder,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontFamily: theme.fontFamily.sans,
          fontSize: theme.fontSize.xs,
          fontWeight: theme.fontWeight.medium,
        },
        animation: "fade",
      }}
    >
      <Tabs.Screen name="reservas" options={{ title: "Reservas", tabBarIcon: icono("event") }} />
      <Tabs.Screen name="pagos" options={{ title: "Pagos", tabBarIcon: icono("payments") }} />
      <Tabs.Screen name="vehiculos" options={{ title: "Vehículos", tabBarIcon: icono("directions-car") }} />
      {/* Solo el superadmin ve la pestaña de solicitudes (href null la oculta). */}
      <Tabs.Screen
        name="solicitudes"
        options={{
          title: "Solicitudes",
          tabBarIcon: icono("how-to-reg"),
          href: esSuperadmin(user) ? undefined : null,
        }}
      />
      <Tabs.Screen name="perfil" options={{ title: "Perfil", tabBarIcon: icono("person") }} />
    </Tabs>
  );
}
