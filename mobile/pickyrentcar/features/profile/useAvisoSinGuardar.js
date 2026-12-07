import { useState } from "react";
import { Alert } from "react-native";
import { usePreventRemove } from "expo-router";
import useAuth from "../../context/AuthContext";

// Pregunta antes de salir de un formulario con cambios (botón, atrás o gesto).
// Devuelve la función que se llama antes de salir sin preguntar, tras guardar.
export default function useAvisoSinGuardar(hayCambios) {
  const { token } = useAuth();
  const [salidaLibre, setSalidaLibre] = useState(false);

  // Sin sesión no hay nada que guardar: no se frena el regreso al login.
  const permitir = usePreventRemove(
    Boolean(token) && hayCambios && !salidaLibre,
    ({ repeat }) => {
      Alert.alert("¿Descartar cambios?", "Tienes cambios sin guardar.", [
        { text: "Seguir editando", style: "cancel" },
        {
          text: "Descartar",
          style: "destructive",
          onPress: () => {
            setSalidaLibre(true);
            repeat();
          },
        },
      ]);
    },
  );

  return () => {
    setSalidaLibre(true);
    permitir();
  };
}
