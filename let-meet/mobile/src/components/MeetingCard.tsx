/**
 * MeetingCard — composite card from the meetings list mockup:
 * status badge, title, summary line, avatar stack, vote progress.
 */

import { StyleSheet, Text, View } from "react-native";

import { AvatarStack, Card, ProgressBar, StatusBadge, type StackPerson } from "./";
import { colors, spacing, typography } from "../theme/tokens";

export type MeetingCardData = {
  id: number | string;
  title: string;
  /** Summary line: "Сб · 16:00 · Кофейня «Зёрна»" or "Выбираем место и время" */
  subtitle?: string | null;
  status: "voting" | "scheduled" | "past" | "cancelled";
  people: StackPerson[];
  /** Vote progress for status === "voting" */
  votes?: { voted: number; total: number };
};

type MeetingCardProps = {
  meeting: MeetingCardData;
  onPress?: (id: MeetingCardData["id"]) => void;
};

export function MeetingCard({ meeting, onPress }: MeetingCardProps) {
  const isVoting = meeting.status === "voting";
  const votesLabel =
    meeting.votes && meeting.votes.total > 0
      ? `${meeting.votes.voted} из ${meeting.votes.total} проголосовали`
      : null;

  return (
    <Card onPress={onPress ? () => onPress(meeting.id) : undefined} style={styles.card}>
      <View style={styles.badgeRow}>
        <StatusBadge status={meeting.status} withCheck={meeting.status === "scheduled"} />
      </View>

      <Text style={styles.title} numberOfLines={1}>
        {meeting.title}
      </Text>
      {meeting.subtitle ? (
        <Text style={styles.subtitle} numberOfLines={1}>
          {meeting.subtitle}
        </Text>
      ) : null}

      <View style={styles.footer}>
        <AvatarStack people={meeting.people} caption={null} />
        {votesLabel ? <Text style={styles.votes}>{votesLabel}</Text> : null}
      </View>

      {isVoting && meeting.votes ? (
        <ProgressBar progress={meeting.votes.total > 0 ? meeting.votes.voted / meeting.votes.total : 0} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  badgeRow: { marginBottom: 2 },
  title: { ...typography.cardTitle },
  subtitle: { ...typography.caption },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  votes: { ...typography.caption, color: colors.textMuted },
});
