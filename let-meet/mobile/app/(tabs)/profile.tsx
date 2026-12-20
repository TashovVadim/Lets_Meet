/**
 * Экран «Профиль» — данные текущего пользователя, редактирование
 * (имя + цвет аватара) и выход. Правки сохраняются через PATCH
 * /users/me и сразу обновляют сессию, чтобы имя/аватар менялись
 * во всём приложении.
 */

import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Pencil } from "lucide-react-native";

import { Avatar, PrimaryButton, Screen } from "../../src/components/ui";
import { ScreenTitle } from "../../src/components";
import { useAuth } from "../../src/auth/AuthProvider";
import { usersApi, type ProfileUser } from "../../src/api/users";
import { colors, radius, spacing, typography } from "../../src/theme/tokens";

const MONTHS_SHORT = [
  "янв.",
  "февр.",
  "мар.",
  "апр.",
  "мая",
  "июня",
  "июля",
  "авг.",
  "сент.",
  "окт.",
  "нояб.",
  "дек.",
];

const AVATAR_PALETTE: { color: string; label: string }[] = [
  { color: colors.avatarBlue, label: "Синий" },
  { color: colors.avatarOrange, label: "Оранжевый" },
  { color: colors.avatarPurple, label: "Фиолетовый" },
  { color: colors.avatarGreen, label: "Зелёный" },
];

function formatSince(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export default function ProfileScreen() {
  const { user, loading, signOut, updateUser } = useAuth();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [avatarColor, setAvatarColor] = useState<string>(colors.avatarBlue);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!user) {
    return (
      <Screen>
        <View style={styles.container}>
          <ScreenTitle space="md">Профиль</ScreenTitle>
          <Text style={styles.caption}>Не авторизован.</Text>
        </View>
      </Screen>
    );
  }

  const memberSince = formatSince((user as ProfileUser).created_at);

  const startEditing = () => {
    setName(user.name);
    setAvatarColor(user.avatar_color || colors.avatarBlue);
    setSaveError(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setSaveError(null);
    setEditing(false);
  };

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setSaveError("Имя не может быть пустым.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    void usersApi
      .updateMe({ name: trimmed, avatar_color: avatarColor })
      .then((updated) => updateUser(updated))
      .then(() => setEditing(false))
      .catch(() => setSaveError("Не удалось сохранить профиль."))
      .finally(() => setSaving(false));
  };

  return (
    <Screen>
      <View style={styles.container}>
        <ScreenTitle space="md">Профиль</ScreenTitle>

        <View style={styles.avatarWrap}>
          <Avatar
            name={editing ? name.trim() || user.name : user.name}
            color={editing ? avatarColor : user.avatar_color}
            size={96}
          />
        </View>

        {editing ? (
          <View style={styles.form}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Имя</Text>
              <TextInput
                accessibilityLabel="Имя профиля"
                placeholder="Как тебя зовут?"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                value={name}
                onChangeText={setName}
                maxLength={80}
                autoCapitalize="sentences"
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Цвет аватара</Text>
              <View style={styles.swatchRow}>
                {AVATAR_PALETTE.map((item) => {
                  const selected = avatarColor === item.color;
                  return (
                    <Pressable
                      key={item.color}
                      accessibilityRole="button"
                      accessibilityLabel={`Цвет аватара ${item.label}`}
                      accessibilityState={{ selected }}
                      onPress={() => setAvatarColor(item.color)}
                      hitSlop={6}
                      style={({ pressed }) => [
                        styles.swatchOuter,
                        selected && styles.swatchOuterSelected,
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <View
                        style={[styles.swatch, { backgroundColor: item.color }]}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {saveError ? <Text style={styles.error}>{saveError}</Text> : null}

            <PrimaryButton
              label="Сохранить"
              loading={saving}
              onPress={save}
              style={{ marginTop: spacing.md }}
            />
            <Pressable onPress={cancelEditing} hitSlop={8} disabled={saving}>
              <Text style={styles.cancel}>Отмена</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.hello}>Привет, {user.name}!</Text>
            <Text style={styles.caption}>Пусть друзья узнают тебя.</Text>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Контакт</Text>
              <Text style={styles.cardValue}>{user.contact}</Text>
              {memberSince ? (
                <>
                  <Text style={[styles.cardTitle, { marginTop: spacing.md }]}>
                    В Let&apos;s Meet с
                  </Text>
                  <Text style={styles.cardValue}>{memberSince}</Text>
                </>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Редактировать профиль"
              onPress={startEditing}
              style={({ pressed }) => [
                styles.editButton,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Pencil size={18} color={colors.primary} />
              <Text style={styles.editText}>Редактировать профиль</Text>
            </Pressable>

            <PrimaryButton
              label="Выйти из профиля"
              onPress={() => void signOut()}
              disabled={loading}
              variant="outline"
              style={{ marginTop: spacing.md }}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  title: { ...typography.title, marginBottom: spacing.md },
  avatarWrap: { alignItems: "center", marginTop: spacing.md },
  hello: { ...typography.heading, textAlign: "center", marginTop: spacing.md },
  caption: { ...typography.caption, textAlign: "center", marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  cardTitle: { ...typography.cardTitle, marginBottom: spacing.xs },
  cardValue: { ...typography.body, color: colors.textSecondary },
  form: { gap: spacing.md },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.text,
  },
  swatchRow: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  swatchOuter: {
    width: 48,
    height: 48,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  swatchOuterSelected: { borderColor: colors.primary },
  swatch: { width: 32, height: 32, borderRadius: 999 },
  error: { ...typography.caption, color: colors.danger },
  cancel: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.md,
  },
  editButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    height: 52,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  editText: { ...typography.button, color: colors.primary },
});
