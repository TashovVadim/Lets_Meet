/**
 * Экран «Детали встречи»: голосование за место (чекбоксы, счётчики
 * голосов, прогресс), предложение своих мест. Время — только список
 * до подзадачи 8.
 */

import { useCallback, useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, CalendarDays, MapPin } from "lucide-react-native";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  IconButton,
  OptionRow,
  ParticipantsCard,
  PlaceMapPicker,
  PrimaryButton,
  ProgressBar,
  SegmentedTabs,
  StatusBadge,
  YandexMapView,
  type MapMarker,
  type PickedPlace,
} from "../../src/components";
import { meetingsApi, type MeetingDetail } from "../../src/api/meetings";
import { useAuth } from "../../src/auth/AuthProvider";
import { formatFullWhen, formatWhen, parseWhen } from "../../src/lib/datetime";
import { colors, radius, spacing, typography } from "../../src/theme/tokens";

type TabKey = "place" | "time";

export default function MeetingDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [detail, setDetail] = useState<MeetingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("place");

  const [suggestText, setSuggestText] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [pickedPlace, setPickedPlace] = useState<PickedPlace>(null);
  const [closing, setClosing] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);

  const [closingTime, setClosingTime] = useState(false);
  const [confirmCloseTime, setConfirmCloseTime] = useState(false);
  const [closeTimeError, setCloseTimeError] = useState<string | null>(null);

  const [suggestTimeDate, setSuggestTimeDate] = useState("");
  const [suggestTimeTime, setSuggestTimeTime] = useState("");
  const [suggestTimeError, setSuggestTimeError] = useState<string | null>(null);
  const [suggestingTime, setSuggestingTime] = useState(false);

  const [inviteBusyId, setInviteBusyId] = useState<number | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [finalizing, setFinalizing] = useState(false);
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [finalizeError, setFinalizeError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await meetingsApi.get(id as string);
      setDetail(data);
    } catch {
      setError("Не удалось загрузить встречу. Проверь соединение и адрес сервера.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <HeaderBar title="Встреча" onBack={() => router.back()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !detail) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <HeaderBar title="Встреча" onBack={() => router.back()} />
        <View style={styles.center}>
          <Text style={styles.error}>{error ?? "Встреча не найдена"}</Text>
          <Pressable onPress={() => void load()} hitSlop={8}>
            <Text style={styles.retry}>Повторить</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const isOrganizer = user?.id === detail.organizer.id;
  const placeClosed = detail.selected_place_id !== null;
  const winner = placeClosed
    ? detail.place_options.find((o) => o.id === detail.selected_place_id) ?? null
    : null;
  const placeMarkers: MapMarker[] = detail.place_options
    .filter((o) => o.latitude != null && o.longitude != null)
    .map((o) => ({
      id: o.id,
      latitude: o.latitude as number,
      longitude: o.longitude as number,
      title: o.name,
      selected: placeClosed ? o.id === detail.selected_place_id : o.voted_by_me,
    }));
  const timeClosed = detail.selected_time_id !== null;
  const winnerTime = timeClosed
    ? detail.time_options.find((o) => o.id === detail.selected_time_id) ?? null
    : null;
  const canSuggest =
    detail.status === "voting" && !placeClosed && (isOrganizer || detail.allow_suggestions);
  const canSuggestTime =
    detail.status === "voting" && !timeClosed && (isOrganizer || detail.allow_suggestions);
  const isVoting = detail.status === "voting";
  const canClosePlace =
    isOrganizer && isVoting && !placeClosed && detail.place_options.length > 0;
  const canCloseTime =
    isOrganizer && isVoting && !timeClosed && detail.time_options.length > 0;
  const hasTimeOptions = detail.time_options.length > 0;
  const canFinalize =
    isOrganizer && isVoting && placeClosed && (!hasTimeOptions || timeClosed);
  const isScheduled = detail.status === "scheduled";

  const closePlace = () => {
    setClosing(true);
    setCloseError(null);
    void meetingsApi
      .closePlace(detail.id)
      .then(setDetail)
      .catch(() => setCloseError("Не удалось закрыть голосование."))
      .finally(() => {
        setClosing(false);
        setConfirmClose(false);
      });
  };

  const closeTime = () => {
    setClosingTime(true);
    setCloseTimeError(null);
    void meetingsApi
      .closeTime(detail.id)
      .then(setDetail)
      .catch(() => setCloseTimeError("Не удалось закрыть голосование."))
      .finally(() => {
        setClosingTime(false);
        setConfirmCloseTime(false);
      });
  };

  const finalize = () => {
    setFinalizing(true);
    setFinalizeError(null);
    void meetingsApi
      .finalize(detail.id)
      .then(setDetail)
      .catch(() => setFinalizeError("Не удалось назначить встречу."))
      .finally(() => {
        setFinalizing(false);
        setConfirmFinalize(false);
      });
  };

  const toggleVoteTime = (optionId: number, next: boolean) => {
    if (!isVoting || timeClosed) return;
    // Оптимистичное обновление; при ошибке — откат перезагрузкой
    setDetail((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        time_options: prev.time_options.map((o) =>
          o.id === optionId
            ? {
                ...o,
                voted_by_me: next,
                vote_count: o.vote_count + (next ? 1 : -1),
              }
            : o,
        ),
      };
    });
    const call = next
      ? meetingsApi.voteTime(optionId)
      : meetingsApi.unvoteTime(optionId);
    void call
      .then(setDetail)
      .catch(() => void load());
  };

  const suggestTime = () => {
    const iso = parseWhen(suggestTimeDate, suggestTimeTime);
    if (!iso) {
      setSuggestTimeError("Формат: ДД.ММ.ГГГГ и ЧЧ:ММ");
      return;
    }
    setSuggestTimeError(null);
    setSuggestingTime(true);
    void meetingsApi
      .addTimeOption(detail.id, iso)
      .then(setDetail)
      .catch(() => setSuggestTimeError("Не удалось добавить слот."))
      .finally(() => {
        setSuggestTimeDate("");
        setSuggestTimeTime("");
        setSuggestingTime(false);
      });
  };

  const toggleVote = (optionId: number, next: boolean) => {
    if (!isVoting || placeClosed) return;
    // Оптимистичное обновление; при ошибке — откат перезагрузкой
    setDetail((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        place_options: prev.place_options.map((o) =>
          o.id === optionId
            ? {
                ...o,
                voted_by_me: next,
                vote_count: o.vote_count + (next ? 1 : -1),
              }
            : o,
        ),
      };
    });
    const call = next
      ? meetingsApi.votePlace(optionId)
      : meetingsApi.unvotePlace(optionId);
    void call
      .then(setDetail)
      .catch(() => void load());
  };

  const suggestPlace = () => {
    const name = suggestText.trim();
    if (!name) return;
    setSuggesting(true);
    void meetingsApi
      .addPlaceOption(
        detail.id,
        name,
        pickedPlace
          ? {
              address: pickedPlace.address,
              latitude: pickedPlace.latitude,
              longitude: pickedPlace.longitude,
            }
          : undefined,
      )
      .then((next) => {
        setDetail(next);
        setPickedPlace(null);
        setShowMapPicker(false);
      })
      .catch(() => undefined)
      .finally(() => {
        setSuggestText("");
        setSuggesting(false);
      });
  };

  const inviteUser = (target: { id: number }) => {
    setInviteBusyId(target.id);
    setInviteError(null);
    void meetingsApi
      .invite(detail.id, { user_id: target.id })
      .then(setDetail)
      .catch(() => setInviteError("Не удалось пригласить. Возможно, уже участник."))
      .finally(() => setInviteBusyId(null));
  };

  const cancelInvite = (userId: number) => {
    setInviteBusyId(userId);
    setInviteError(null);
    void meetingsApi
      .cancelInvite(detail.id, userId)
      .then(setDetail)
      .catch(() => setInviteError("Не удалось отменить приглашение."))
      .finally(() => setInviteBusyId(null));
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HeaderBar title="Встреча" onBack={() => router.back()} />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.badgeWrap}>
          <StatusBadge status={detail.status} withCheck={detail.status === "scheduled"} />
        </View>
        <Text style={styles.title}>{detail.title}</Text>
        {detail.description ? (
          <Text style={styles.description}>{detail.description}</Text>
        ) : null}
        <Text style={styles.meta}>
          Организатор: {detail.organizer.name} · участников: {detail.participants.length}
        </Text>

        <ParticipantsCard
          participants={detail.participants}
          currentUserId={user?.id ?? -1}
          canInvite={isOrganizer && isVoting}
          onInvite={inviteUser}
          onCancelInvite={cancelInvite}
          busyUserId={inviteBusyId}
          error={inviteError}
        />

        {isScheduled && winner ? (
          <View style={styles.finalWrap}>
            <Text style={styles.finalTitle}>Встреча назначена</Text>
            <View style={styles.finalRow}>
              <MapPin size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.finalMain}>{winner.name}</Text>
                {winner.address ? (
                  <Text style={styles.finalSub}>{winner.address}</Text>
                ) : null}
              </View>
            </View>
            {winnerTime ? (
              <View style={styles.finalRow}>
                <CalendarDays size={18} color={colors.primary} />
                <Text style={[styles.finalMain, { flex: 1 }]}>
                  {formatFullWhen(winnerTime.start_at)}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {isVoting ? (
          <View style={styles.progressWrap}>
            <Text style={styles.progressText}>
              {detail.votes_count} из {detail.votes_total} проголосовали
            </Text>
            <ProgressBar
              progress={detail.votes_total > 0 ? detail.votes_count / detail.votes_total : 0}
            />
            <Text style={styles.abstainHint}>
              Можешь воздержаться — просто не выбирай ничего.
            </Text>
          </View>
        ) : null}

        <SegmentedTabs<TabKey>
          tabs={[
            { key: "place", label: "Место" },
            { key: "time", label: "Время" },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === "place" ? (
          <View>
            {placeMarkers.length > 0 ? (
              <YandexMapView
                markers={placeMarkers}
                height={200}
                initialCenter={[
                  placeMarkers[0].latitude,
                  placeMarkers[0].longitude,
                ]}
              />
            ) : null}
            {placeClosed && winner ? (
              <View style={styles.winnerWrap}>
                <Text style={styles.winnerTitle}>Место выбрано</Text>
                <Text style={styles.winnerName}>{winner.name}</Text>
              </View>
            ) : null}
            {detail.place_options.map((o) => (
              <OptionRow
                key={o.id}
                option={{
                  id: o.id,
                  title: o.name,
                  subtitle: o.address ?? o.category ?? null,
                  votesCount: o.vote_count,
                  selected: placeClosed
                    ? o.id === detail.selected_place_id
                    : o.voted_by_me,
                }}
                onToggle={(optId, next) => toggleVote(Number(optId), next)}
                disabled={!isVoting || placeClosed}
              />
            ))}

            {canClosePlace ? (
              <View style={styles.closeWrap}>
                {closeError ? <Text style={styles.closeError}>{closeError}</Text> : null}
                <PrimaryButton
                  label={confirmClose ? "Да, закрыть голосование" : "Закрыть голосование за место"}
                  loading={closing}
                  onPress={() => {
                    if (confirmClose) {
                      closePlace();
                    } else {
                      setConfirmClose(true);
                    }
                  }}
                />
                {confirmClose && !closing ? (
                  <Pressable onPress={() => setConfirmClose(false)} hitSlop={8}>
                    <Text style={styles.cancelClose}>Отмена</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {canSuggest ? (
              <View style={styles.suggestWrap}>
                <Text style={styles.suggestTitle}>Предложить место</Text>
                <View style={styles.suggestRow}>
                  <View style={{ flex: 1 }}>
                    <TextInput
                      placeholder="Название места"
                      placeholderTextColor={colors.textMuted}
                      style={styles.suggestInput}
                      value={suggestText}
                      onChangeText={setSuggestText}
                    />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Предложить"
                    onPress={suggestPlace}
                    disabled={suggesting}
                    style={({ pressed }) => [
                      styles.suggestButton,
                      pressed && { opacity: 0.85 },
                      suggesting && { opacity: 0.6 },
                    ]}
                  >
                    <Text style={styles.suggestButtonText}>Добавить</Text>
                  </Pressable>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Указать место на карте"
                  onPress={() => setShowMapPicker((prev) => !prev)}
                  style={({ pressed }) => [
                    styles.mapToggle,
                    pressed && { opacity: 0.8 },
                    showMapPicker && styles.mapToggleActive,
                  ]}
                >
                  <MapPin size={16} color={showMapPicker ? "#fff" : colors.primary} />
                  <Text
                    style={[
                      styles.mapToggleText,
                      showMapPicker && styles.mapToggleTextActive,
                    ]}
                  >
                    {showMapPicker ? "Скрыть карту" : "Указать на карте"}
                  </Text>
                </Pressable>
                {showMapPicker ? (
                  <PlaceMapPicker
                    value={pickedPlace}
                    onChange={setPickedPlace}
                    initialCenter={
                      placeMarkers.length > 0
                        ? [placeMarkers[0].latitude, placeMarkers[0].longitude]
                        : undefined
                    }
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        ) : (
          <View>
            {timeClosed && winnerTime ? (
              <View style={styles.winnerWrap}>
                <Text style={styles.winnerTitle}>Время выбрано</Text>
                <Text style={styles.winnerName}>{formatFullWhen(winnerTime.start_at)}</Text>
              </View>
            ) : null}
            {detail.time_options.length === 0 ? (
              <Text style={styles.hint}>Варианты времени ещё не предложены.</Text>
            ) : (
              detail.time_options.map((o) => (
                <OptionRow
                  key={o.id}
                  option={{
                    id: o.id,
                    title: formatWhen(o.start_at),
                    subtitle: formatFullWhen(o.start_at),
                    votesCount: o.vote_count,
                    selected: timeClosed
                      ? o.id === detail.selected_time_id
                      : o.voted_by_me,
                  }}
                  onToggle={(optId, next) => toggleVoteTime(Number(optId), next)}
                  disabled={!isVoting || timeClosed}
                />
              ))
            )}

            {canCloseTime ? (
              <View style={styles.closeWrap}>
                {closeTimeError ? <Text style={styles.closeError}>{closeTimeError}</Text> : null}
                <PrimaryButton
                  label={confirmCloseTime ? "Да, закрыть голосование" : "Закрыть голосование за время"}
                  loading={closingTime}
                  onPress={() => {
                    if (confirmCloseTime) {
                      closeTime();
                    } else {
                      setConfirmCloseTime(true);
                    }
                  }}
                />
                {confirmCloseTime && !closingTime ? (
                  <Pressable onPress={() => setConfirmCloseTime(false)} hitSlop={8}>
                    <Text style={styles.cancelClose}>Отмена</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {canSuggestTime ? (
              <View style={styles.suggestWrap}>
                <Text style={styles.suggestTitle}>Предложить время</Text>
                <View style={styles.suggestRow}>
                  <View style={styles.whenField}>
                    <TextInput
                      placeholder="ДД.ММ.ГГГГ"
                      placeholderTextColor={colors.textMuted}
                      style={styles.suggestInput}
                      value={suggestTimeDate}
                      onChangeText={setSuggestTimeDate}
                    />
                  </View>
                  <View style={styles.whenField}>
                    <TextInput
                      placeholder="ЧЧ:ММ"
                      placeholderTextColor={colors.textMuted}
                      style={styles.suggestInput}
                      value={suggestTimeTime}
                      onChangeText={setSuggestTimeTime}
                    />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Добавить время"
                    onPress={suggestTime}
                    disabled={suggestingTime}
                    style={({ pressed }) => [
                      styles.suggestButton,
                      pressed && { opacity: 0.85 },
                      suggestingTime && { opacity: 0.6 },
                    ]}
                  >
                    <Text style={styles.suggestButtonText}>Добавить</Text>
                  </Pressable>
                </View>
                {suggestTimeError ? (
                  <Text style={styles.closeError}>{suggestTimeError}</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        )}

        {canFinalize ? (
          <View style={styles.closeWrap}>
            {finalizeError ? <Text style={styles.closeError}>{finalizeError}</Text> : null}
            <PrimaryButton
              label={confirmFinalize ? "Да, назначить встречу" : "Назначить встречу"}
              loading={finalizing}
              onPress={() => {
                if (confirmFinalize) {
                  finalize();
                } else {
                  setConfirmFinalize(true);
                }
              }}
            />
            {confirmFinalize && !finalizing ? (
              <Pressable onPress={() => setConfirmFinalize(false)} hitSlop={8}>
                <Text style={styles.cancelClose}>Отмена</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function HeaderBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <IconButton onPress={onBack} accessibilityLabel="Назад">
        <ChevronLeft size={22} color={colors.text} />
      </IconButton>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerSpacer} />
    </View>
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm },
  badgeWrap: { marginTop: spacing.xs },
  title: { ...typography.heading, marginTop: spacing.xs },
  description: { ...typography.caption },
  meta: { ...typography.caption, color: colors.textMuted },
  progressWrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  progressText: { ...typography.caption, color: colors.textMuted },
  abstainHint: { ...typography.caption, color: colors.textMuted, fontSize: 12 },
  hint: { ...typography.caption },
  suggestWrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  suggestTitle: { ...typography.body, fontWeight: "700", marginBottom: spacing.sm },
  suggestRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  suggestInput: {
    height: 48,
    width: "100%",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.text,
  },
  suggestButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    height: 48,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  suggestButtonText: { ...typography.caption, color: "#fff", fontWeight: "700" },
  mapToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    marginTop: spacing.sm,
  },
  mapToggleActive: { backgroundColor: colors.primary },
  mapToggleText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: "700",
  },
  mapToggleTextActive: { color: "#fff" },
  error: { ...typography.body, color: colors.danger, textAlign: "center" },
  retry: { ...typography.body, color: colors.primary, fontWeight: "700" },
  winnerWrap: {
    backgroundColor: colors.primarySoft ?? colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.xs,
  },
  winnerTitle: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  winnerName: { ...typography.heading },
  closeWrap: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  cancelClose: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: "center",
  },
  closeError: { ...typography.caption, color: colors.danger },
  whenField: { flex: 1 },
  finalWrap: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    padding: spacing.md,
    gap: spacing.sm,
  },
  finalTitle: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  finalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  finalMain: { ...typography.body, fontWeight: "700" },
  finalSub: { ...typography.caption, color: colors.textMuted },
});
