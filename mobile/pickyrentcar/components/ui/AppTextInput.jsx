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

const { colors, fontFamily, fontSize, fontWeight, radius, spacing, status } = theme;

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
  error = null,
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

      <View style={[s.inputContainer, error && s.inputContainerError]}>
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

      {error ? <Text style={s.errorText}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  labelContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1],
    marginBottom: spacing[2],
  },

  label: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.foreground,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    height: 46,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing[4],
  },

  inputContainerError: {
    borderColor: status.cancelada.text,
  },

  errorText: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.xs,
    color: status.cancelada.text,
    marginTop: spacing[1],
    marginLeft: spacing[2],
  },

  leftIcon: {
    marginRight: spacing[2],
  },

  input: {
    flex: 1,
    fontFamily: fontFamily.sans,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.foreground,
    paddingVertical: 0,
  },
});