/**
 * EmptyState — friendly placeholder for empty lists.
 */

import { StyleSheet, Text, View } from "react-native";

import { colors, radius, spacing, typography } from "../theme/tokens";

type EmptyStateProps = {
  emoji?: string;
  title: string;
  subtitle?: string;
};

export function EmptyState({ emoji = "📅", title, subtitle }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    paddingVertical: spacing.xl * 2,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
  },
  emoji: { fontSize: 40, marginBottom: spacing.sm },
  title: { ...typography.body, fontWeight: "700", textAlign: "center" },
  subtitle: {
    ...typography.caption,
    textAlign: "center",
    marginTop: spacing.xs,
  },
});
