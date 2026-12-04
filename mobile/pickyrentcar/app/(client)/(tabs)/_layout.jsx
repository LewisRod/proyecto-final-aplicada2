import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Tabs } from "expo-router";
import { theme } from "../../../constants/Theme.js";

const activeColor = theme.colors.sidebarPrimary;
const inactiveColor = theme.colors.mutedForeground;

export default function TabsScreen() {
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
      }}
    >
      
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ size, focused }) => (
            <MaterialIcons
              name="home"
              color={focused ? activeColor : inactiveColor}
              size={size}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="vehicle"
        options={{
          title: "Vehículos",
          tabBarIcon: ({ size, focused }) => (
            <MaterialIcons
              name="directions-car"
              color={focused ? activeColor : inactiveColor}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="booking"
        options={{
          title: "Reservas",
          tabBarIcon: ({ size, focused }) => (
            <MaterialIcons
              name="event"
              color={focused ? activeColor : inactiveColor}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: ({ size, focused }) => (
            <MaterialIcons
              name="person"
              color={focused ? activeColor : inactiveColor}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reserve"
        options={{
          tabBarItemStyle: { display: "none" },
          tabBarStyle: { display: "none" },
        }}
      />
    </Tabs>
  );
}