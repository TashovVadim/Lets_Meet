/**
 * OptionRow — voting option row ("Кофейня «Зёрна» / 2 голоса")
 * with a thumbnail and a voting checkbox.
 */

import { StyleSheet, Text, View } from "react-native";
import { Pressable } from "react-native";
import { MapPin } from "lucide-react-native";

import { Checkbox } from "./Checkbox";
import { colors, radius, shadows, spacing, typography } from "../theme/tokens";

export type OptionRowData = {
  id: number | string;
  title: string;
  subtitle?: string | null;
  votesCount?: number;
  selected?: boolean;
};

type OptionRowProps = {
  option: OptionRowData;
  onToggle: (id: OptionRowData["id"], next: boolean) => void;
  onOpen?: (id: OptionRowData["id"]) => void;
  /** When true the checkbox cannot be changed (e.g. voting closed). */
  disabled?: boolean;
};

/** Форма слова «голос»: 1 голос, 2-4 голоса, 5+ голосов */
export function pluralVotes(n: number): string {
  if (n % 10 === 1 && n % 100 !== 11) return `${n} голос`;
  if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) {
    return `${n} голоса`;
  }
  return `${n} голосов`;
}

export function OptionRow({ option, onToggle, onOpen, disabled }: OptionRowProps) {
  const selected = !!option.selected;

  const rowStyle = [
    styles.row,
    selected && styles.rowSelected,
    disabled && styles.rowDisabled,
  ];

  if (onOpen) {
    return (
      <Pressable
        onPress={() => onOpen(option.id)}
        style={({ pressed }) => [...rowStyle, pressed && { opacity: 0.9 }]}
      >
        <OptionRowBody option={option} disabled={!!disabled} onToggle={onToggle} />
      </Pressable>
    );
  }
  return (
    <View style={rowStyle}>
      <OptionRowBody option={option} disabled={!!disabled} onToggle={onToggle} />
    </View>
  );
}

function OptionRowBody({
  option,
  disabled,
  onToggle,
}: {
  option: OptionRowData;
  disabled: boolean;
  onToggle: (id: OptionRowData["id"], next: boolean) => void;
}) {
  return (
    <>
      <View style={styles.thumb}>
        <MapPin size={18} color={colors.textMuted} />
      </View>

      <View style={styles.textBlock}>
        <Text style={styles.title}>{option.title}</Text>
        {option.subtitle ? (
          <Text style={styles.subtitle}>{option.subtitle}</Text>
        ) : null}
        {option.votesCount !== undefined ? (
          <Text style={styles.votes}>{pluralVotes(option.votesCount)}</Text>
        ) : null}
      </View>

      <Checkbox
        checked={!!option.selected}
        disabled={disabled}
        onChange={(next) => onToggle(option.id, next)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  rowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  rowDisabled: { opacity: 0.6 },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  textBlock: { flex: 1 },
  title: { ...typography.cardTitle },
  subtitle: { ...typography.caption, marginTop: 2 },
  votes: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 4,
  },
});
