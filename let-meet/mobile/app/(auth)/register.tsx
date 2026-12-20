/**
 * Экран регистрации: имя, контакт, пароль, цвет аватара.
 */

import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { useRouter } from "expo-router";

import { AppTextInput, Avatar, PrimaryButton, Screen } from "../../src/components/ui";
import { ApiError } from "../../src/api/client";
import { useAuth } from "../../src/auth/AuthProvider";
import { colors, radius, spacing, typography } from "../../src/theme/tokens";

const AVATAR_COLORS = [
  colors.avatarBlue,
  colors.avatarOrange,
  colors.avatarPurple,
  colors.avatarGreen,
];

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const router = useRouter();

  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!name.trim() || !contact.trim() || password.length < 6) {
      setError("Имя и контакт обязательны, пароль — минимум 6 символов.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signUp({
        name: name.trim(),
        contact: contact.trim(),
        password,
        avatar_color: avatarColor,
      });
      router.replace("/(tabs)");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setError("Такой контакт уже зарегистрирован.");
      } else if (e instanceof Error && e.message.includes("Network")) {
        setError(
          "Нет связи с сервером. На экране входа раскройте «Адрес сервера» и укажите http://IP-компьютера:8000/api."
        );
      } else {
        setError("Не удалось создать профиль. Попробуйте ещё раз.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.container}>
        <Text style={styles.logo}>Let&apos;s Meet</Text>
        <Text style={styles.title}>Новый профиль</Text>
        <Text style={styles.subtitle}>Пусть друзья узнают тебя.</Text>

        <AppTextInput
          label="Как тебя зовут?"
          placeholder="Например, Вася"
          value={name}
          onChangeText={setName}
        />
        <AppTextInput
          label="Контакт (email или телефон)"
          placeholder="Например, vasya@test.ru"
          autoCapitalize="none"
          keyboardType="email-address"
          value={contact}
          onChangeText={setContact}
        />
        <AppTextInput
          label="Пароль"
          placeholder="Минимум 6 символов"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <View style={styles.avatarBlock}>
          <Avatar name={name || "Я"} color={avatarColor} size={48} />
          <View style={styles.colorRow}>
            {AVATAR_COLORS.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="radio"
                accessibilityState={{ selected: c === avatarColor }}
                onPress={() => setAvatarColor(c)}
                style={[
                  styles.colorDot,
                  { backgroundColor: c },
                  c === avatarColor && styles.colorDotActive,
                ]}
              />
            ))}
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <PrimaryButton
          label="Создать профиль"
          onPress={onSubmit}
          loading={loading}
          style={{ marginTop: spacing.md }}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>Уже есть профиль? </Text>
          <Link href="/(auth)/login" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.link}>Войти</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
  logo: {
    ...typography.heading,
    color: colors.primary,
    marginBottom: spacing.lg,
  },
  title: { ...typography.title, marginBottom: spacing.xs },
  subtitle: { ...typography.caption, marginBottom: spacing.lg },
  avatarBlock: {
    alignItems: "center",
    marginVertical: spacing.md,
  },
  colorRow: {
    flexDirection: "row",
    marginTop: spacing.md,
  },
  colorDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginHorizontal: spacing.sm,
    borderWidth: 2,
    borderColor: "transparent",
  },
  colorDotActive: { borderColor: colors.text },
  error: {
    ...typography.caption,
    color: colors.warning,
    fontWeight: "600",
    marginBottom: spacing.sm,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: spacing.lg,
  },
  footerText: { ...typography.caption },
  link: { ...typography.caption, color: colors.primary, fontWeight: "700" },
});
