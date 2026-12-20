/**
 * FadeInView, Skeleton, MeetingCardSkeleton — лёгкие анимационные
 * утилиты: плавное появление карточек и пульсирующие скелетоны
 * вместо спиннеров в списках.
 */

import { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import type { ReactNode } from "react";

import { colors, radius, shadows, spacing } from "../theme/tokens";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

/** Fade + slight slide-up on mount. */
export function FadeInView({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(6)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 220,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [opacity, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

/** Pulsing gray block used to build skeletons. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const pulse = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 0.5,
          duration: 700,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View style={[styles.block, style, { opacity: pulse }]} />
  );
}

/** Skeleton that mimics the shape of MeetingCard. */
export function MeetingCardSkeleton() {
  return (
    <View style={[styles.card]}>
      <Skeleton style={styles.badge} />
      <Skeleton style={styles.title} />
      <Skeleton style={styles.subtitle} />
      <View style={styles.footer}>
        <View style={styles.avatars}>
          <Skeleton style={styles.avatar} />
          <Skeleton style={[styles.avatar, { marginLeft: -10 }]} />
          <Skeleton style={[styles.avatar, { marginLeft: -10 }]} />
        </View>
        <Skeleton style={styles.votes} />
      </View>
      <Skeleton style={styles.progress} />
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadows.card,
  },
  badge: { width: 130, height: 22, borderRadius: 999 },
  title: { width: "70%", height: 18, marginTop: 2 },
  subtitle: { width: "45%", height: 13 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xs,
  },
  avatars: { flexDirection: "row" },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  votes: { width: 120, height: 12 },
  progress: { height: 8, borderRadius: radius.sm },
});
