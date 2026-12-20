/**
 * ScreenTitle: заголовок экрана с фирменным знаком Let's Meet
 * (два «пузыря» речи — оранжевый и синий) слева от текста.
 * Используется на вкладках «Встречи», «Приглашения», «Профиль».
 */

import { Image, StyleSheet, Text, View } from "react-native";

import { spacing, typography } from "../theme/tokens";

type ScreenTitleProps = {
  children: string;
  /** Отступ снизу: xs / sm (по умолчанию) / md */
  space?: "xs" | "sm" | "md";
};

const SPACE = {
  xs: spacing.xs,
  sm: spacing.sm,
  md: spacing.md,
} as const;

const LOGO = require("../../assets/logo-mark.png");

export function ScreenTitle({ children, space = "sm" }: ScreenTitleProps) {
  return (
    <View style={[styles.row, { marginBottom: SPACE[space] }]}>
      <Image source={LOGO} style={styles.logo} resizeMode="contain" />
      <Text style={styles.title}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 30,
    height: 27,
  },
  title: {
    ...typography.title,
  },
});
