/**
 * AvatarStack — overlapping avatar circles + "N участника" caption.
 * Mirrors the meeting cards in the mockups.
 */

import { StyleSheet, Text, View } from "react-native";

import { Avatar } from "./ui";
import { colors, spacing, typography } from "../theme/tokens";

export type StackPerson = {
  id: number | string;
  name: string;
  color: string;
};

type AvatarStackProps = {
  people: StackPerson[];
  maxVisible?: number;
  caption?: string | null;
};

export function AvatarStack({ people, maxVisible = 3, caption }: AvatarStackProps) {
  const visible = people.slice(0, maxVisible);
  const hidden = people.length - visible.length;

  return (
    <View style={styles.row}>
      <View style={styles.stack}>
        {visible.map((p, i) => (
          <View key={p.id} style={[styles.item, { zIndex: visible.length - i }]}>
            <Avatar name={p.name} color={p.color} size={36} />
          </View>
        ))}
        {hidden > 0 ? (
          <View style={[styles.item, { zIndex: 0 }]}>
            <View style={[styles.more, { width: 36, height: 36, borderRadius: 18 }]}>
              <Text style={styles.moreText}>+{hidden}</Text>
            </View>
          </View>
        ) : null}
      </View>
      {caption !== null ? (
        <Text style={styles.caption}>
          {caption ?? `${people.length} участника`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  stack: {
    flexDirection: "row",
  },
  item: {
    marginLeft: -8,
  },
  more: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  moreText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  caption: { ...typography.caption },
});
