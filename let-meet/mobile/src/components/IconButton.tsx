/**
 * IconButton — round circle button (back arrow, close X, dots menu).
 */

import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";

import { colors } from "../theme/tokens";

type IconButtonProps = {
  onPress: () => void;
  children: React.ReactNode;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({ onPress, children, accessibilityLabel, style }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.circle, pressed && { opacity: 0.75 }, style]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
});
