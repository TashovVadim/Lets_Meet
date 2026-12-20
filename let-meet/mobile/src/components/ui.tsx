/**
 * Shared UI atoms following the Let's Meet design language:
 * rounded cards, blue primary buttons, soft borders.
 */

import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  type ViewStyle,
} from "react-native";
import type { ReactNode } from "react";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, radius, spacing, typography } from "../theme/tokens";

// --- PrimaryButton ---

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "outline";
  style?: ViewStyle;
};

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
  style,
}: PrimaryButtonProps) {
  const isPrimary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isPrimary ? styles.buttonPrimary : styles.buttonOutline,
        pressed && styles.buttonPressed,
        (disabled || loading) && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? "#fff" : colors.primary} />
      ) : (
        <Text style={[styles.buttonLabel, !isPrimary && { color: colors.primary }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

// --- TextInput ---

type AppTextInputProps = TextInputProps & {
  label?: string;
  /** Style for the outer wrapper (e.g. flex sizing inside rows). */
  wrapStyle?: ViewStyle;
};

export function AppTextInput({ label, style, wrapStyle, ...props }: AppTextInputProps) {
  return (
    <View style={[styles.inputWrap, wrapStyle]}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[styles.input, style]}
        {...props}
      />
    </View>
  );
}

// --- Avatar (colored circle with first letter, per design) ---

type AvatarProps = {
  name: string;
  color: string;
  size?: number;
};

export function Avatar({ name, color, size = 40 }: AvatarProps) {
  const fontSize = Math.round(size * 0.42);
  return (
    <View
      accessibilityLabel={`Аватар: ${name}`}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
      ]}
    >
      <Text style={{ color: "#fff", fontWeight: "700", fontSize }}>
        {name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}

// --- Screen (safe container) ---

type ScreenProps = {
  children: ReactNode;
  edges?: ("top" | "bottom" | "left" | "right")[];
};

export function Screen({ children, edges = ["top"] }: ScreenProps) {
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },

  button: {
    height: 52,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonOutline: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.55 },
  buttonLabel: { ...typography.button, color: "#fff" },

  inputWrap: { marginBottom: spacing.md },
  inputLabel: {
    ...typography.body,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  input: {
    height: 52,
    width: "100%",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.text,
  },

  avatar: {
    alignItems: "center",
    justifyContent: "center",
  },
});
