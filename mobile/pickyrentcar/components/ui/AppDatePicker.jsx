import React from "react";
import { View, StyleSheet } from "react-native";
import { Calendar } from "react-native-calendars";
import { theme } from "../../constants/Theme.js";

export default function AppDatePicker({
  value,
  onChangeDate,
  minimumDate,
}) {
  return (
    <View style={s.container}>
      <Calendar
        style={s.calendar}
        minDate={minimumDate}
        onDayPress={(day) => {
          onChangeDate(day.dateString);
        }}
        markedDates={
          value
            ? {
                [value]: {
                  selected: true,
                  selectedColor: theme.colors.sky500,
                  selectedTextColor: theme.colors.primaryForeground,
                },
              }
            : {}
        }
        theme={{
          calendarBackground: theme.colors.card,
          todayTextColor: theme.colors.sky600,
          arrowColor: theme.colors.sky500,
          monthTextColor: theme.colors.primary,
          dayTextColor: theme.colors.foreground,
          textDisabledColor: theme.colors.mutedForeground,
          textSectionTitleColor: theme.colors.mutedForeground,
          selectedDayBackgroundColor: theme.colors.sky500,
          selectedDayTextColor: theme.colors.primaryForeground,
          textDayFontFamily: theme.fontFamily.sans,
          textMonthFontFamily: theme.fontFamily.heading,
          textDayHeaderFontFamily: theme.fontFamily.sans,
          textDayFontWeight: theme.fontWeight.medium,
          textMonthFontWeight: theme.fontWeight.bold,
          textDayHeaderFontWeight: theme.fontWeight.semibold,
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    width: "100%",
    minHeight: 340,
  },

  calendar: {
    height: 340,
    width: "100%",
  },
});