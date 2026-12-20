/**
 * Экран «Приглашения» — входящие приглашения на встречи.
 * Можно принять или отклонить; после ответа карточка исчезает,
 * принятая встреча появляется в списке «Предстоящие».
 */

import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CalendarDays } from "lucide-react-native";

import {
  Avatar,
  EmptyState,
  FadeInView,
  MeetingCardSkeleton,
  PrimaryButton,
  ScreenTitle,
} from "../../src/components";
import { meetingsApi, type MeetingShort } from "../../src/api/meetings";
import { invitationsBadge } from "../../src/store/invitationsBadge";
import { colors, radius, spacing, typography } from "../../src/theme/tokens";

export default function InvitationsScreen() {
  const [invitations, setInvitations] = useState<MeetingShort[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await meetingsApi.listInvitations();
      setInvitations(data);
      invitationsBadge.set(data.length);
    } catch {
      setError("Не удалось загрузить приглашения. Проверь соединение и адрес сервера.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const respond = (meetingId: number, response: "accepted" | "declined") => {
    setBusyId(meetingId);
    void meetingsApi
      .respond(meetingId, response)
      .then(() => {
        setInvitations((prev) => prev.filter((m) => m.id !== meetingId));
        invitationsBadge.set(invitations.length - 1);
      })
      .catch(() => undefined)
      .finally(() => setBusyId(null));
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.container}>
        <ScreenTitle space="xs">Приглашения</ScreenTitle>
        <Text style={styles.subtitle}>Кто-то уже придумал повод увидеться.</Text>

        {loading ? (
          <View style={styles.list}>
            <MeetingCardSkeleton />
            <MeetingCardSkeleton />
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.error}>{error}</Text>
            <Pressable onPress={() => void load()} hitSlop={8}>
              <Text style={styles.retry}>Повторить</Text>
            </Pressable>
          </View>
        ) : invitations.length === 0 ? (
          <EmptyState
            emoji="📬"
            title="Пока приглашений нет"
            subtitle="Как только тебя позовут на встречу — она появится здесь."
          />
        ) : (
          <ScrollView
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          >
            {invitations.map((meeting) => {
              const organizer = meeting.participants[0];
              const busy = busyId === meeting.id;
              return (
                <FadeInView key={meeting.id}>
                <View style={styles.card}>
                  <View style={styles.headerRow}>
                    <Avatar
                      name={organizer?.name ?? "?"}
                      color={organizer?.avatar_color ?? colors.avatarOrange}
                      size={36}
                    />
                    <Text style={styles.headerText}>
                      {organizer?.name ?? "Кто-то"} приглашает тебя
                    </Text>
                  </View>

                  <Text style={styles.cardTitle}>{meeting.title}</Text>

                  <View style={styles.metaRow}>
                    <CalendarDays size={16} color={colors.textMuted} />
                    <Text style={styles.metaText}>идёт голосование</Text>
                  </View>

                  <View style={styles.actionsRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Отклонить приглашение ${meeting.title}`}
                      onPress={() => respond(meeting.id, "declined")}
                      disabled={busy}
                      style={({ pressed }) => [
                        styles.declineButton,
                        pressed && { opacity: 0.85 },
                        busy && { opacity: 0.6 },
                      ]}
                    >
                      <Text style={styles.declineText}>Отклонить</Text>
                    </Pressable>
                    <PrimaryButton
                      label="Присоединиться"
                      loading={busy}
                      onPress={() => respond(meeting.id, "accepted")}
                      style={styles.acceptButton}
                    />
                  </View>
                </View>
                </FadeInView>
              );
            })}
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  title: { ...typography.title, marginBottom: spacing.xs },
  subtitle: { ...typography.caption, marginBottom: spacing.md },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm },
  error: { ...typography.body, color: colors.danger, textAlign: "center" },
  retry: { ...typography.body, color: colors.primary, fontWeight: "700" },
  list: { paddingBottom: spacing.xl, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  headerText: { ...typography.body, color: colors.textSecondary, flex: 1 },
  cardTitle: { ...typography.cardTitle, marginBottom: spacing.xs },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  metaText: { ...typography.caption, color: colors.textMuted },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  declineButton: {
    height: 48,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  declineText: { ...typography.caption, color: colors.textSecondary, fontWeight: "700" },
  acceptButton: { flex: 1, flexDirection: "row", justifyContent: "center" },
});
