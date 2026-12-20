/**
 * ParticipantsCard — список участников встречи со статусами приглашений.
 * Организатор (пока идёт голосование) видит поиск и приглашение новых
 * участников, а также крестик у тех, кто ещё не ответил.
 */

import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Search, X } from "lucide-react-native";

import { Avatar } from "./ui";
import { usersApi, type UserBrief } from "../api/users";
import type { InviteStatus, Participant } from "../api/meetings";
import { colors, radius, spacing, typography } from "../theme/tokens";

const STATUS_LABELS: Record<InviteStatus, string> = {
  accepted: "Принял",
  pending: "Ждёт ответа",
  declined: "Отклонил",
};

const STATUS_COLORS: Record<InviteStatus, { bg: string; text: string }> = {
  accepted: { bg: colors.successSoft, text: colors.success },
  pending: { bg: colors.warningSoft, text: colors.warning },
  declined: { bg: colors.surfaceMuted, text: colors.textMuted },
};

type ParticipantsCardProps = {
  participants: Participant[];
  currentUserId: number;
  /** Organizer can invite / cancel while the meeting is voting. */
  canInvite: boolean;
  onInvite: (user: UserBrief) => void;
  onCancelInvite: (userId: number) => void;
  busyUserId: number | null;
  error?: string | null;
};

export function ParticipantsCard({
  participants,
  currentUserId,
  canInvite,
  onInvite,
  onCancelInvite,
  busyUserId,
  error,
}: ParticipantsCardProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserBrief[] | null>(null);
  const [searching, setSearching] = useState(false);

  const runSearch = useCallback(
    (text: string) => {
      setQuery(text);
      const q = text.trim();
      if (q.length < 2) {
        setResults(null);
        return;
      }
      setSearching(true);
      void usersApi
        .search(q)
        .then((users) => {
          const invitedIds = new Set(participants.map((p) => p.user.id));
          setResults(users.filter((u) => !invitedIds.has(u.id)));
        })
        .catch(() => setResults(null))
        .finally(() => setSearching(false));
    },
    [participants],
  );

  const inviteAndClear = (user: UserBrief) => {
    onInvite(user);
    setQuery("");
    setResults(null);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Участники · {participants.length}</Text>

      {participants.map((p) => {
        const isOrganizerRole = p.role === "organizer";
        const statusColors = STATUS_COLORS[p.invite_status];
        const cancellable = canInvite && p.invite_status === "pending";
        const busy = busyUserId === p.user.id;
        return (
          <View key={p.id} style={styles.row}>
            <Avatar
              name={p.user.name}
              color={p.user.avatar_color || colors.avatarBlue}
              size={36}
            />
            <View style={styles.rowMain}>
              <Text style={styles.name}>
                {p.user.name}
                {p.user.id === currentUserId ? " (ты)" : ""}
              </Text>
              {isOrganizerRole ? (
                <Text style={[styles.chipText, { color: colors.primary }]}>
                  Организатор
                </Text>
              ) : (
                <View
                  style={[styles.chip, { backgroundColor: statusColors.bg }]}
                >
                  <Text style={[styles.chipText, { color: statusColors.text }]}>
                    {STATUS_LABELS[p.invite_status]}
                  </Text>
                </View>
              )}
            </View>
            {cancellable ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Отменить приглашение ${p.user.name}`}
                onPress={() => onCancelInvite(p.user.id)}
                disabled={busy}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.cancelButton,
                  pressed && { opacity: 0.7 },
                  busy && { opacity: 0.4 },
                ]}
              >
                <X size={16} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        );
      })}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {canInvite ? (
        <View style={styles.inviteBlock}>
          <View style={styles.searchRow}>
            <View style={styles.searchIconWrap}>
              <Search size={16} color={colors.textMuted} />
            </View>
            <Text style={styles.searchPlaceholder}>Пригласить: имя или email</Text>
          </View>
          <TextInputRow value={query} onChange={runSearch} />
          {searching ? (
            <ActivityIndicator
              color={colors.primary}
              style={styles.searchSpinner}
              size="small"
            />
          ) : null}
          {results && results.length > 0
            ? results.map((u) => (
                <Pressable
                  key={u.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Пригласить ${u.name}`}
                  onPress={() => inviteAndClear(u)}
                  style={({ pressed }) => [
                    styles.resultRow,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Avatar name={u.name} color={u.avatar_color} size={28} />
                  <Text style={styles.resultName}>{u.name}</Text>
                  <Text style={styles.resultAction}>Пригласить</Text>
                </Pressable>
              ))
            : null}
          {results && results.length === 0 && query.trim().length >= 2 ? (
            <Text style={styles.noResults}>Никого не нашли</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Tiny inline text input row. */
function TextInputRow({
  value,
  onChange,
}: {
  value: string;
  onChange: (t: string) => void;
}) {
  return (
    <TextInput
      accessibilityLabel="Поиск участников для приглашения"
      placeholderTextColor={colors.textMuted}
      style={styles.searchInput}
      value={value}
      onChangeText={onChange}
      autoCapitalize="none"
    />
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: { ...typography.body, fontWeight: "700" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  rowMain: { flex: 1, gap: 2 },
  name: { ...typography.body },
  chip: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  chipText: { fontSize: 12, fontWeight: "600" },
  cancelButton: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  error: { ...typography.caption, color: colors.danger },
  inviteBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  searchIconWrap: { width: 18, alignItems: "center" },
  searchPlaceholder: { ...typography.caption, color: colors.textMuted },
  searchInput: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.text,
  },
  searchSpinner: { alignSelf: "flex-start" },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  resultName: { ...typography.body, flex: 1 },
  resultAction: { ...typography.caption, color: colors.primary, fontWeight: "700" },
  noResults: { ...typography.caption, color: colors.textMuted },
});
