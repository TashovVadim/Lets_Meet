/**
 * Экран «Новая встреча»: название, описание, участники, варианты
 * места и времени, «друзья могут предлагать». POST /meetings.
 */

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  ChevronLeft,
  MapPin,
  Plus,
  Search,
  Trash2,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  AppTextInput,
  Avatar,
  Checkbox,
  IconButton,
  PlaceMapPicker,
  PrimaryButton,
  type PickedPlace,
} from "../src/components";
import { meetingsApi } from "../src/api/meetings";
import { usersApi } from "../src/api/users";
import type { UserBrief } from "../src/api/meetings";
import { colors, radius, spacing, typography } from "../src/theme/tokens";
import { parseWhen } from "../src/lib/datetime";

type PlaceDraft = {
  id: number;
  name: string;
  picked?: PickedPlace;
};
type TimeDraft = { id: number; date: string; time: string };

let draftSeq = 0;
const nextId = () => ++draftSeq;

export default function CreateMeetingScreen() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [allowSuggestions, setAllowSuggestions] = useState(true);

  // Participants picker
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<UserBrief[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Options
  const [places, setPlaces] = useState<PlaceDraft[]>([
    { id: nextId(), name: "" },
  ]);
  const [times, setTimes] = useState<TimeDraft[]>([
    { id: nextId(), date: "", time: "" },
  ]);
  const [mapPickerId, setMapPickerId] = useState<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search users with a small debounce
  useEffect(() => {
    setSearching(true);
    const timer = setTimeout(() => {
      usersApi
        .search(query)
        .then(setCandidates)
        .catch(() => setCandidates([]))
        .finally(() => setSearching(false));
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const toggleParticipant = useCallback((id: number, on: boolean) => {
    setSelectedIds((prev) => (on ? [...prev, id] : prev.filter((x) => x !== id)));
  }, []);

  const submit = useCallback(async () => {
    setError(null);
    if (!title.trim()) {
      setError("Придумай название встречи");
      return;
    }
    const placeOptions = places
      .map((p) => ({
        name: p.name.trim(),
        ...(p.picked
          ? {
              address: p.picked.address,
              latitude: p.picked.latitude,
              longitude: p.picked.longitude,
            }
          : {}),
      }))
      .filter((p) => p.name);
    const timeOptions: { start_at: string }[] = [];
    for (const t of times) {
      if (!t.date.trim() && !t.time.trim()) continue;
      const iso = parseWhen(t.date, t.time);
      if (!iso) {
        setError("Формат даты и времени: ДД.ММ.ГГГГ и ЧЧ:ММ");
        return;
      }
      timeOptions.push({ start_at: iso });
    }

    setSubmitting(true);
    try {
      await meetingsApi.create({
        title: title.trim(),
        description: description.trim() || null,
        allow_suggestions: allowSuggestions,
        participant_ids: selectedIds,
        place_options: placeOptions,
        time_options: timeOptions,
      });
      // Бейдж не трогаем: приглашения получают другие пользователи,
      // а свой счётчик таб обновит сам при следующей загрузке.
      router.back();
    } catch {
      setError("Не удалось создать встречу. Попробуй ещё раз.");
    } finally {
      setSubmitting(false);
    }
  }, [title, description, allowSuggestions, selectedIds, places, times, router]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <IconButton
          onPress={() => router.back()}
          accessibilityLabel="Назад"
        >
          <ChevronLeft size={22} color={colors.text} />
        </IconButton>
        <Text style={styles.headerTitle}>Новая встреча</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>Что за встреча?</Text>
        <AppTextInput
          label="Название"
          placeholder="Например, Планы на пятницу"
          value={title}
          onChangeText={setTitle}
        />
        <AppTextInput
          label="Описание (необязательно)"
          placeholder="О чём собераемся?"
          value={description}
          onChangeText={setDescription}
          multiline
        />

        <Text style={styles.sectionTitle}>Кого зовёшь?</Text>
        <View style={styles.searchWrap}>
          <Search size={18} color={colors.textMuted} style={styles.searchIcon} />
          <TextInputFlat
            placeholder="Найти по имени"
            value={query}
            onChangeText={setQuery}
          />
        </View>
        {searching ? (
          <ActivityIndicator color={colors.primary} style={styles.searchSpinner} />
        ) : candidates.length === 0 ? (
          <Text style={styles.hint}>Никого не нашли. Попробуй другое имя.</Text>
        ) : (
          candidates.map((u) => {
            const on = selectedIds.includes(u.id);
            return (
              <View key={u.id} style={styles.personRow}>
                <Avatar name={u.name} color={u.avatar_color} size={36} />
                <Text style={styles.personName}>{u.name}</Text>
                <Checkbox
                  checked={on}
                  onChange={(next) => toggleParticipant(u.id, next)}
                />
              </View>
            );
          })
        )}

        <Text style={styles.sectionTitle}>Где можно собраться?</Text>
        {places.map((p, i) => (
          <View key={p.id}>
            <View style={styles.optionRow}>
              <View style={styles.optionInput}>
                <AppTextInput
                  placeholder={`Место ${i + 1}${p.picked ? " · точка на карте ✓" : ""}`}
                  value={p.name}
                  onChangeText={(text) =>
                    setPlaces((prev) =>
                      prev.map((x) => (x.id === p.id ? { ...x, name: text } : x)),
                    )
                  }
                />
              </View>
              <IconButton
                onPress={() =>
                  setMapPickerId((prev) => (prev === p.id ? null : p.id))
                }
                accessibilityLabel={`Выбрать место ${i + 1} на карте`}
              >
                <MapPin
                  size={18}
                  color={p.picked ? colors.primary : colors.textMuted}
                />
              </IconButton>
              {places.length > 1 ? (
                <IconButton
                  onPress={() => {
                    setPlaces((prev) => prev.filter((x) => x.id !== p.id));
                    if (mapPickerId === p.id) setMapPickerId(null);
                  }}
                  accessibilityLabel={`Удалить место ${i + 1}`}
                >
                  <Trash2 size={18} color={colors.textMuted} />
                </IconButton>
              ) : null}
            </View>
            {mapPickerId === p.id ? (
              <PlaceMapPicker
                value={p.picked ?? null}
                onChange={(picked) =>
                  setPlaces((prev) =>
                    prev.map((x) =>
                      x.id === p.id
                        ? {
                            ...x,
                            picked: picked ?? undefined,
                            // Если имя ещё пустое — подставляем адрес из карты
                            name:
                              !x.name.trim() && picked?.address
                                ? picked.address.split(",")[0]
                                : x.name,
                          }
                        : x,
                    ),
                  )
                }
              />
            ) : null}
          </View>
        ))}
        <PressableAdd
          label="Добавить место"
          onPress={() =>
            setPlaces((prev) => [...prev, { id: nextId(), name: "" }])
          }
        />

        <Text style={styles.sectionTitle}>Когда можно собраться?</Text>
        {times.map((t, i) => (
          <View key={t.id} style={styles.optionRow}>
            <View style={styles.whenInputs}>
              <AppTextInput
                placeholder="ДД.ММ.ГГГГ"
                value={t.date}
                wrapStyle={styles.whenField}
                onChangeText={(text) =>
                  setTimes((prev) =>
                    prev.map((x) => (x.id === t.id ? { ...x, date: text } : x)),
                  )
                }
              />
              <AppTextInput
                placeholder="ЧЧ:ММ"
                value={t.time}
                wrapStyle={styles.whenField}
                onChangeText={(text) =>
                  setTimes((prev) =>
                    prev.map((x) => (x.id === t.id ? { ...x, time: text } : x)),
                  )
                }
              />
            </View>
            {times.length > 1 ? (
              <IconButton
                onPress={() => setTimes((prev) => prev.filter((x) => x.id !== t.id))}
                accessibilityLabel={`Удалить время ${i + 1}`}
              >
                <Trash2 size={18} color={colors.textMuted} />
              </IconButton>
            ) : null}
          </View>
        ))}
        <PressableAdd
          label="Добавить время"
          onPress={() =>
            setTimes((prev) => [...prev, { id: nextId(), date: "", time: "" }])
          }
        />

        <View style={styles.suggestRow}>
          <View style={styles.suggestText}>
            <Text style={styles.suggestTitle}>Друзья могут предлагать варианты</Text>
            <Text style={styles.hint}>
              Если включить, участники смогут добавлять свои места и время
            </Text>
          </View>
          <Switch
            value={allowSuggestions}
            onValueChange={setAllowSuggestions}
            trackColor={{ false: colors.surfaceMuted, true: colors.primary }}
            thumbColor="#fff"
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <PrimaryButton
          label="Создать встречу"
          onPress={() => void submit()}
          loading={submitting}
          style={styles.submit}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

/** Borderless input for the search field. */
function TextInputFlat(props: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      placeholderTextColor={colors.textMuted}
      style={styles.searchInput}
      {...props}
    />
  );
}

function PressableAdd({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.add, pressed && { opacity: 0.8 }]}
    >
      <Plus size={18} color={colors.primary} />
      <Text style={styles.addText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  headerTitle: { ...typography.heading, flex: 1, textAlign: "center" },
  headerSpacer: { width: 44 },
  body: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.sm },
  sectionTitle: {
    ...typography.heading,
    fontSize: 18,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    height: 48,
  },
  searchIcon: { marginRight: spacing.sm },
  searchInput: { flex: 1, fontSize: 15, color: colors.text },
  searchSpinner: { paddingVertical: spacing.sm },
  hint: { ...typography.caption, marginTop: spacing.xs },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  personName: { ...typography.body, flex: 1 },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  optionInput: { flex: 1 },
  whenInputs: {
    flex: 1,
    flexDirection: "row",
    gap: spacing.sm,
  },
  whenField: { flex: 1, marginBottom: 0 },
  suggestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  suggestText: { flex: 1 },
  suggestTitle: { ...typography.body, fontWeight: "700" },
  error: {
    ...typography.caption,
    color: colors.danger,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  submit: { marginTop: spacing.md },
  add: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
  },
  addText: { ...typography.caption, color: colors.primary, fontWeight: "700" },
});
