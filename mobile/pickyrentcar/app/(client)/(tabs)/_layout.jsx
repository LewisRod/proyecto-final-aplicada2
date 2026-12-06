import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Tabs } from "expo-router";
import { theme } from "../../../constants/Theme.js";
import { View, Image, Text, StyleSheet } from "react-native";
import useAuth from "../../../context/AuthContext";

const activeColor = theme.colors.sidebarPrimary;
const inactiveColor = theme.colors.mutedForeground;

const getUserInitials = (user) => {
  const name = user?.nombre || user?.name || user?.email || "";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || "U";
};

export default function TabsScreen() {
  const { user } = useAuth();
  const initials = getUserInitials(user);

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

const styles = StyleSheet.create({
  avatarCircle: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1.5,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarText: {
    fontFamily: theme.fontFamily.sans,
    fontWeight: theme.fontWeight.bold,
    textAlign: "center",
  },
});