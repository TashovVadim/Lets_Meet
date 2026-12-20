/**
 * Small typed wrapper over AsyncStorage for auth session data.
 * Keys are namespaced to avoid collisions.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

const KEYS = {
  accessToken: "letsmeet.access_token",
  refreshToken: "letsmeet.refresh_token",
  user: "letsmeet.user",
} as const;

export type SessionUser = {
  id: number;
  contact: string;
  name: string;
  avatar_color: string;
  avatar_url: string | null;
};

export const sessionStorage = {
  async getAccessToken(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.accessToken);
  },
  async getRefreshToken(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.refreshToken);
  },
  async getUser(): Promise<SessionUser | null> {
    const raw = await AsyncStorage.getItem(KEYS.user);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  },
  async save(accessToken: string, refreshToken: string, user: SessionUser) {
    await Promise.all([
      AsyncStorage.setItem(KEYS.accessToken, accessToken),
      AsyncStorage.setItem(KEYS.refreshToken, refreshToken),
      AsyncStorage.setItem(KEYS.user, JSON.stringify(user)),
    ]);
  },
  /** Persist an updated profile without touching the tokens. */
  async saveUser(user: SessionUser) {
    await AsyncStorage.setItem(KEYS.user, JSON.stringify(user));
  },
  async clear() {
    await Promise.all([
      AsyncStorage.removeItem(KEYS.accessToken),
      AsyncStorage.removeItem(KEYS.refreshToken),
      AsyncStorage.removeItem(KEYS.user),
    ]);
  },
};
