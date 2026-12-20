/**
 * Экран «Встречи» — список карточек с бейджами статусов, аватарами
 * и прогрессом голосования. Данные — из GET /meetings.
 */

import { useCallback, useEffect, useState } from "react";
import { useRouter, useFocusEffect } from "expo-router";
import { Plus } from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  EmptyState,
  FadeInView,
  MeetingCard,
  MeetingCardSkeleton,
  SegmentedTabs,
  ScreenTitle,
  type MeetingCardData,
} from "../../src/components";
import { meetingsApi, type MeetingShort, type MeetingsScope } from "../../src/api/meetings";
import { formatWhen } from "../../src/lib/datetime";
import { colors, radius, spacing, typography } from "../../src/theme/tokens";

function toCardData(m: MeetingShort): MeetingCardData {
  const subtitle =
    m.status === "scheduled" && m.selected_time
      ? [
          formatWhen(m.selected_time),
          m.selected_place_name,
        ]
          .filter(Boolean)
          .join(" · ")
      : m.status === "voting"
        ? "Выбираем место и время"
        : m.selected_place_name ?? null;

  return {
    id: m.id,
    title: m.title,
    subtitle,
    status: m.status,
    people: m.participants.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.avatar_color,
    })),
    votes:
      m.status === "voting" && m.votes_total > 0
        ? { voted: m.votes_count, total: m.votes_total }
        : undefined,
  };
}

type TabKey = MeetingsScope;

export default function MeetingsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("upcoming");
  const [meetings, setMeetings] = useState<MeetingShort[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (scope: TabKey) => {
    setLoading(true);
    setError(null);
    try {
      const data = await meetingsApi.list(scope);
      setMeetings(data);
    } catch {
      setError("Не удалось загрузить встречи. Проверь соединение и адрес сервера (экран входа → «Адрес сервера»).");
    } finally {
      setLoading(false);
    }
  }, []);

  // Загрузка при показе экрана (в т.ч. возврат с экрана создания встречи)
  useFocusEffect(
    useCallback(() => {
      void load(tab);
    }, [tab, load]),
  );

  const cards = (meetings ?? []).map(toCardData);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.container}>
        <ScreenTitle>Встречи</ScreenTitle>

        <SegmentedTabs<TabKey>
          tabs={[
            { key: "upcoming", label: "Предстоящие" },
            { key: "past", label: "Прошедшие" },
          ]}
          value={tab}
          onChange={setTab}
        />

        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        >
          {loading ? (
            <View style={styles.list}>
              <MeetingCardSkeleton />
              <MeetingCardSkeleton />
              <MeetingCardSkeleton />
            </View>
          ) : error ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Повторить загрузку"
              onPress={() => void load(tab)}
            >
              <EmptyState
                emoji="😕"
                title={error}
                subtitle="Нажми, чтобы повторить"
              />
            </Pressable>
          ) : cards.length === 0 ? (
            <EmptyState
              emoji="📅"
              title="Пока ничего нет"
              subtitle="Создай первую встречу и позови друзей"
            />
          ) : (
            cards.map((m) => (
              <FadeInView key={m.id}>
                <MeetingCard
                  meeting={m}
                  onPress={(id) => router.push(`/meeting/${id}`)}
                />
              </FadeInView>
            ))
          )}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Создать встречу"
          onPress={() => router.push("/create")}
          style={({ pressed }) => [styles.createButton, pressed && { opacity: 0.9 }]}
        >
          <Plus size={20} color="#fff" />
          <Text style={styles.createText}>Создать встречу</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  title: { ...typography.title, marginBottom: spacing.sm },
  list: { gap: spacing.md, paddingBottom: spacing.md },
  createButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    height: 52,
    marginTop: spacing.xs,
  },
  createText: { ...typography.button, color: "#fff" },
});
