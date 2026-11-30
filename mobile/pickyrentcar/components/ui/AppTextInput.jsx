import { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { theme } from "../../constants/Theme.js";

const { colors, fontFamily, fontSize, fontWeight, radius, spacing, components } =
  theme;

export default function TextInputComponent({
  label,
  leftIcon = null,
  rightIcon = null,
  onRightPress,
  value,
  onChangeText,
  placeholder,
  style,
  secureTextEntry = false,
  keyboardType = "default",
  autoCapitalize = "sentences",
}) {
  const [showPassword, setShowPassword] = useState(false);

  const isPassword =
    secureTextEntry ||
    rightIcon === "visibility" ||
    rightIcon === "visibility-off";

  return (
    <View style={style}>
      {label ? (
        <View style={s.labelContainer}>
          <Text style={s.label}>{label}</Text>
        </View>
      ) : null}

      <View style={s.inputContainer}>
        {leftIcon && (
          <MaterialIcons
            name={leftIcon}
            size={18}
            color={colors.mutedForeground}
            style={s.leftIcon}
          />
        )}

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry={isPassword ? !showPassword : false}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          style={s.input}
        />

        {isPassword ? (
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
            <MaterialIcons
              name={showPassword ? "visibility-off" : "visibility"}
              size={18}
              color={colors.mutedForeground}
            />
          </TouchableOpacity>
        ) : (
          rightIcon && (
            <TouchableOpacity onPress={onRightPress} disabled={!onRightPress}>
              <MaterialIcons
                name={rightIcon}
                size={18}
                color={colors.mutedForeground}
              />
            </TouchableOpacity>
          )
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  labelContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1],
    marginBottom: spacing[1],
  },

  label: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.foreground,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: components.inputHeight,
    backgroundColor: colors.inputBg30,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius["4xl"],
    paddingHorizontal: spacing[3],
  },

  leftIcon: {
    marginRight: spacing[2],
  },

  input: {
    flex: 1,
    fontFamily: fontFamily.sans,
    fontSize: fontSize.base,
    color: colors.foreground,
    paddingVertical: spacing[2],
  },
});