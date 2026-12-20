/**
 * Checkbox — square voting checkbox from the mockups.
 * Unchecked: white with soft border; checked: blue with white check.
 */

import { Pressable, StyleSheet, View } from "react-native";
import { Check } from "lucide-react-native";

import { colors } from "../theme/tokens";

type CheckboxProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
};

export function Checkbox({ checked, onChange, disabled }: CheckboxProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      hitSlop={10}
      style={({ pressed }) => [
        styles.box,
        checked && styles.checked,
        disabled && styles.disabled,
        pressed && { opacity: 0.8 },
      ]}
    >
      {checked ? <Check size={16} color="#fff" strokeWidth={3} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  disabled: { opacity: 0.5 },
});
