import React, { useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { theme } from "../../constants/Theme.js";

const { colors, fontFamily, fontSize, fontWeight, spacing } = theme;

export default function AppDatePicker({
  label,
  value,
  onChangeDate,
  minimumDate,
}) {
  const [show, setShow] = useState(true);

  return (
    <View style={s.container}>
      {label && <Text style={s.label}>{label}</Text>}

      {show && (
        <DateTimePicker
          value={value ? new Date(value) : new Date()}
          mode="date"
          minimumDate={minimumDate}
          onChange={(event, date) => {
            if (event.type === "set" && date) {
              onChangeDate(date);
            }
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
  },

  label: {
    fontFamily: fontFamily.sans,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.foreground,
    marginBottom: spacing[1],
  },
});