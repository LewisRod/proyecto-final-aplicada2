import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
} from "react-native";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import GoogleIcon from "./GoogleIcon.jsx";
import { theme } from "../../constants/Theme.js";

const { colors, fontFamily, fontSize, fontWeight, radius, spacing, components } =
  theme;

export default function ButtonComponent({
  title = "Guardar",
  onAction,
  isDark = true,
  icon = null,
  iconColor = null,
  isLoading = false,
  disabled = false,
  style,
}) {
  const isDisabled = Boolean(isLoading || disabled);
  const textColor = isDark ? colors.primaryForeground : colors.foreground;
  const backgroundColor = isDark ? colors.primary : colors.white;
  const borderColor = isDark ? colors.primary : colors.border;

  return (
    <TouchableOpacity
      onPress={onAction}
      activeOpacity={0.8}
      disabled={isDisabled}
      style={[
        s.button,
        {
          backgroundColor,
          borderColor,
          opacity: isDisabled ? components.disabledOpacity : 1,
        },
        style,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <>
          {icon === "google" ? (
            <GoogleIcon size={18} />
          ) : (
            icon && (
              <FontAwesome
                name={icon}
                size={18}
                color={iconColor || textColor}
              />
            )
          )}

          <Text style={[s.text, { color: textColor }, icon && s.textWithIcon]}>
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  button: {
    width: "100%",
    minHeight: spacing[12],
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[2],
    borderRadius: radius["4xl"],
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  text: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },

  textWithIcon: {
    marginLeft: spacing[2],
  },
});