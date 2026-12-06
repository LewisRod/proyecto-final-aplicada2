import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import useAuth from "../../../context/AuthContext";

export default function Profile() {
  const { user, logout } = useAuth();

  return (
    <SafeAreaView style={s.container}>
      <Text style={s.title}>Perfil</Text>
      {!!user?.email && <Text style={s.email}>{user.email}</Text>}

      <TouchableOpacity style={s.btn} onPress={logout} activeOpacity={0.8}>
        <Text style={s.btnText}>Cerrar sesión</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0f172a",
  },
  email: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 8,
  },
  btn: {
    backgroundColor: "#dc2626",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
  },
  btnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
  },
});