/**
 * Card — base surface container (white, rounded, soft shadow).
 */

import { StyleSheet, View, type ViewStyle } from "react-native";
import { Pressable } from "react-native";

import { colors, radius, shadows, spacing } from "../theme/tokens";

type CardProps = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
};

export function Card({ children, onPress, style }: CardProps) {
  const body = <View style={[styles.card, style]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) =>
        pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] }
      }
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadows.card,
  },
});
