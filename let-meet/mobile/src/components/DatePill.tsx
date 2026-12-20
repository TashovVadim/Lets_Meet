/**
 * DatePill — day switcher from the time voting screen ("Пт 30").
 */

import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius, typography } from "../theme/tokens";

export type DatePillData = {
  key: string;
  weekday: string;
  day: string;
};

type DatePillProps = {
  item: DatePillData;
  active: boolean;
  onPress: (key: string) => void;
};

export function DatePill({ item, active, onPress }: DatePillProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.weekday}, ${item.day}`}
      accessibilityState={{ selected: active }}
      onPress={() => onPress(item.key)}
      style={({ pressed }) => [
        styles.pill,
        active && styles.pillActive,
        pressed && { opacity: 0.85 },
      ]}
    >
      <Text style={[styles.weekday, active && styles.textActive]}>{item.weekday}</Text>
      <Text style={[styles.day, active && styles.textActive]}>{item.day}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  pillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  weekday: { ...typography.caption, fontSize: 12 },
  day: { ...typography.heading, fontSize: 18 },
  textActive: { color: "#fff" },
});
