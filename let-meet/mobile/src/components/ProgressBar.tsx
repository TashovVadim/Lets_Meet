/**
 * ProgressBar — "2 из 3 проголосовали" indicator from the meetings list.
 * Ширина заливки плавно анимируется при изменении прогресса.
 */

import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { colors, radius } from "../theme/tokens";

type ProgressBarProps = {
  /** 0..1 */
  progress: number;
};

export function ProgressBar({ progress }: ProgressBarProps) {
  const clamped = Math.min(1, Math.max(0, progress));
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: clamped,
      duration: 320,
      useNativeDriver: false, // width — layout property
    }).start();
  }, [anim, clamped]);

  const width = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, { width }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
});
