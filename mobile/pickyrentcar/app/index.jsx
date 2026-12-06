import { Redirect } from "expo-router";
import useAuth from "../context/AuthContext";
import { ActivityIndicator, Image, View, StyleSheet } from "react-native";
import { useEffect, useState } from "react";
import { theme } from "../constants/Theme.js";
import { rutaInicio } from "../utils/roles.js";

export default function DefaultScreen() {
  const { isCheckingSession, token, user } = useAuth();
  const [minSplashDone, setMinSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinSplashDone(true);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  if (isCheckingSession || !minSplashDone) {
    return (
      <View style={styles.container}>
        <Image
          source={require("../assets/images/PickyRentCa-ico.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <ActivityIndicator
          size={30}
          color={theme.colors.sidebarPrimary}
          style={styles.loader}
        />
      </View>
    );
  }

  if (token) {
    return <Redirect href={rutaInicio(user)} />;
  }

  return <Redirect href="/(auth)/login" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background || theme.colors.black,
    justifyContent: "center",
    alignItems: "center",
  },
  logo: {
    width: 140,
    height: 140,
  },
  loader: {
    marginTop: 20,
  },
});