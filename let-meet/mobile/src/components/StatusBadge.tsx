/**
 * StatusBadge — colored pill for meeting status
 * ("Нужен твой голос", "Встреча назначена", etc.).
 */

import { StyleSheet, Text, View } from "react-native";

import { statusColors } from "../theme/tokens";

const LABELS: Record<string, string> = {
  voting: "Нужен твой голос",
  scheduled: "Встреча назначена",
  past: "Завершена",
  cancelled: "Отменена",
};

type StatusBadgeProps = {
  status: string;
  label?: string;
  withCheck?: boolean;
};

export function StatusBadge({ status, label, withCheck }: StatusBadgeProps) {
  const palette = statusColors[status] ?? statusColors.past;
  const text = label ?? LABELS[status] ?? status;
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      {withCheck ? <Text style={{ color: palette.text, fontSize: 12 }}>✓</Text> : null}
      <Text style={[styles.text, { color: palette.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: "600",
  },
});
