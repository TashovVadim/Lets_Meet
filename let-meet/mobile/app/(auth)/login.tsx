/**
 * Экран входа: контакт + пароль + настройка адреса сервера.
 */

import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { useRouter } from "expo-router";

import { AppTextInput, PrimaryButton, Screen } from "../../src/components/ui";
import { ApiError } from "../../src/api/client";
import { useAuth } from "../../src/auth/AuthProvider";
import {
  getApiBaseUrl,
  getDefaultApiBaseUrl,
  loadApiBaseUrl,
  saveApiBaseUrl,
} from "../../src/api/config";
import { colors, spacing, typography } from "../../src/theme/tokens";

/** Понятное сообщение об ошибке входа (в т.ч. с подсказкой про адрес сервера). */
function describeAuthError(e: unknown): string {
  if (e instanceof ApiError && e.status === 401) {
    return "Неверный контакт или пароль.";
  }
  if (e instanceof ApiError && e.status >= 500) {
    return "Ошибка сервера. Убедитесь, что backend запущен и БД накатила миграции.";
  }
  const message = e instanceof Error ? e.message : "";
  const networkDown =
    message.includes("Network request failed") ||
    message.includes("Failed to fetch") ||
    message.includes("NetworkError") ||
    message.includes("fetch") /* generic network failure on native/web */;
  if (networkDown) {
    return "Нет связи с сервером. Раскройте «Адрес сервера» ниже и укажите адрес backend'а, например http://192.168.1.5:8000/api (IP компьютера в Wi-Fi сети).";
  }
  return "Не удалось войти. Проверьте подключение и адрес сервера.";
}

export default function LoginScreen() {
  const { signIn } = useAuth();
  const router = useRouter();

  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [serverOpen, setServerOpen] = useState(false);
  const [serverUrl, setServerUrl] = useState("");
  const [serverSaved, setServerSaved] = useState(false);

  // Подтягиваем сохранённый адрес при открытии экрана.
  useEffect(() => {
    loadApiBaseUrl().then((url) => setServerUrl(url));
  }, []);

  const applyServerUrl = async (next: string) => {
    const applied = await saveApiBaseUrl(next);
    setServerUrl(applied);
    setServerSaved(true);
    setTimeout(() => setServerSaved(false), 2000);
  };

  const onSubmit = async () => {
    if (!contact.trim() || !password) {
      setError("Заполните контакт и пароль.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signIn(contact.trim(), password);
      router.replace("/(tabs)");
    } catch (e) {
      setError(describeAuthError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.container}>
        <Text style={styles.logo}>Let&apos;s Meet</Text>
        <Text style={styles.title}>Вход</Text>
        <Text style={styles.subtitle}>Рады видеть вас снова.</Text>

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
          placeholder="Введите пароль"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <PrimaryButton
          label="Войти"
          onPress={onSubmit}
          loading={loading}
          style={{ marginTop: spacing.md }}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>Ещё нет профиля? </Text>
          <Link href="/(auth)/register" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.link}>Создать</Text>
            </Pressable>
          </Link>
        </View>

        <View style={styles.serverSection}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Настройки адреса сервера"
            onPress={() => setServerOpen((v) => !v)}
            style={styles.serverToggle}
            hitSlop={8}
          >
            <Text style={styles.serverToggleText}>
              {serverOpen ? "▾ Адрес сервера" : "▸ Адрес сервера"}
            </Text>
          </Pressable>
          {serverOpen ? (
            <View style={styles.serverBody}>
              <AppTextInput
                label="Backend API"
                placeholder={getDefaultApiBaseUrl()}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                value={serverUrl}
                onChangeText={setServerUrl}
              />
              <View style={styles.serverActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Сбросить адрес сервера"
                  onPress={() => applyServerUrl("")}
                  style={styles.serverReset}
                  hitSlop={8}
                >
                  <Text style={styles.serverResetText}>Сбросить</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Сохранить адрес сервера"
                  onPress={() => applyServerUrl(serverUrl)}
                  style={styles.serverSave}
                  hitSlop={8}
                >
                  <Text style={styles.serverSaveText}>
                    {serverSaved ? "Сохранено ✓" : "Сохранить"}
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.serverHint}>
                Пример: https://адрес-приложения/api или http://192.168.1.5:8000/api
              </Text>
              <Text style={styles.serverHint}>
                Текущий: {getApiBaseUrl()}
              </Text>
            </View>
          ) : null}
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
  serverSection: { marginTop: spacing.xl },
  serverToggle: { alignSelf: "flex-start", paddingVertical: spacing.xs },
  serverToggleText: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: "600",
  },
  serverBody: { marginTop: spacing.xs },
  serverActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  serverReset: { paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  serverResetText: { ...typography.caption, color: colors.textMuted },
  serverSave: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  serverSaveText: { ...typography.caption, color: "#FFFFFF", fontWeight: "700" },
  serverHint: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm },
  footerText: { ...typography.caption },
  link: { ...typography.caption, color: colors.primary, fontWeight: "700" },
});
