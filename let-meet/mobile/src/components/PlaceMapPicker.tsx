/**
 * PlaceMapPicker: поиск места по названию + выбор точки тапом по карте Яндекса.
 * После выбора точки адрес определяется автоматически (reverse geocoding).
 */

import { useCallback, useEffect, useState } from "react";
import { Crosshair, Loader2, MapPin, Search } from "lucide-react-native";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { geocodeApi, type SearchPlace } from "../api/geocode";
import { colors, radius, spacing, typography } from "../theme/tokens";
import { YandexMapView, type PickPoint } from "./YandexMapView";

export type PickedPlace = {
  latitude: number;
  longitude: number;
  address: string | null;
} | null;

type PlaceMapPickerProps = {
  value: PickedPlace;
  onChange: (place: PickedPlace) => void;
  /** Стартовый центр карты */
  initialCenter?: [number, number];
};

export function PlaceMapPicker({
  value,
  onChange,
  initialCenter = [56.838, 60.597],
}: PlaceMapPickerProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  const trimmedQuery = query.trim();
  const queryActive = trimmedQuery.length >= 3;
  // Показываем результаты только для активного (достаточно длинного) запроса
  const visibleResults = queryActive ? results : [];

  // Поиск с задержкой
  useEffect(() => {
    if (!queryActive) return;
    const timer = setTimeout(() => {
      setSearching(true);
      geocodeApi
        .search(
          trimmedQuery,
          { latitude: initialCenter[0], longitude: initialCenter[1] },
        )
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [trimmedQuery, queryActive, initialCenter]);

  const applyReverse = useCallback(
    (lat: number, lon: number) => {
      setResolving(true);
      setHint(null);
      geocodeApi
        .reverse(lat, lon)
        .then((res) => {
          onChange({
            latitude: lat,
            longitude: lon,
            address: res.name ? `${res.name}` : res.address,
          });
        })
        .catch(() => {
          onChange({ latitude: lat, longitude: lon, address: null });
          setHint("Не удалось определить адрес — точка сохранена.");
        })
        .finally(() => setResolving(false));
    },
    [onChange],
  );

  const handlePick = useCallback(
    (lat: number, lon: number) => {
      applyReverse(lat, lon);
    },
    [applyReverse],
  );

  const chooseSearchResult = (place: SearchPlace) => {
    setQuery(place.name);
    setResults([]);
    onChange({
      latitude: place.latitude,
      longitude: place.longitude,
      address: place.address,
    });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.searchRow}>
        <Search size={18} color={colors.textMuted} style={styles.searchIcon} />
        <TextInput
          placeholder="Поиск места по названию или адресу"
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
        />
        {searching ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : null}
      </View>

      {visibleResults.length > 0 ? (
        <View style={styles.resultsWrap}>
          <ScrollView
            style={styles.resultsScroll}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            {results.map((place, index) => (
              <Pressable
                key={`${place.latitude}-${place.longitude}-${index}`}
                onPress={() => chooseSearchResult(place)}
                style={({ pressed }) => [
                  styles.resultRow,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <MapPin size={16} color={colors.primary} />
                <View style={styles.resultText}>
                  <Text style={styles.resultName} numberOfLines={1}>
                    {place.name}
                  </Text>
                  {place.address ? (
                    <Text style={styles.resultAddress} numberOfLines={2}>
                      {place.address}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <Text style={styles.mapHint}>
        Или нажми на карту, чтобы выбрать точку вручную
      </Text>

      <YandexMapView
        height={200}
        initialCenter={initialCenter}
        initialZoom={12}
        onPickPoint={handlePick}
        pickMarker={
          value
            ? { latitude: value.latitude, longitude: value.longitude }
            : null
        }
      />

      {resolving ? (
        <View style={styles.pickedRow}>
          <Loader2 size={16} color={colors.primary} />
          <Text style={styles.pickedText}>Определяем адрес…</Text>
        </View>
      ) : value ? (
        <View style={styles.pickedRow}>
          <Crosshair size={16} color={colors.primary} />
          <View style={styles.pickedTextWrap}>
            <Text style={styles.pickedText} numberOfLines={2}>
              {value.address ??
                `${value.latitude.toFixed(5)}, ${value.longitude.toFixed(5)}`}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Очистить выбранное место"
            onPress={() => onChange(null)}
            hitSlop={8}
          >
            <Text style={styles.clearText}>Сбросить</Text>
          </Pressable>
        </View>
      ) : null}

      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  searchRow: {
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
  resultsWrap: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    maxHeight: 160,
  },
  resultsScroll: { maxHeight: 160 },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  resultText: { flex: 1 },
  resultName: { ...typography.caption, fontWeight: "700" },
  resultAddress: { ...typography.caption, color: colors.textMuted, fontSize: 11 },
  mapHint: { ...typography.caption, color: colors.textMuted, fontSize: 12 },
  pickedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pickedTextWrap: { flex: 1 },
  pickedText: { ...typography.caption, color: colors.text, flex: 1 },
  clearText: { ...typography.caption, color: colors.danger, fontWeight: "700" },
  hint: { ...typography.caption, color: colors.textMuted, fontSize: 12 },
});
