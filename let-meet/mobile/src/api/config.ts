/**
 * Backend base URL resolution with runtime override.
 *
 * Rules:
 *  - EXPO_PUBLIC_API_URL env var sets the build-time default
 *    (set in .env or via `expo start`);
 *  - native: the address is derived from the Expo dev server host, so Expo Go
 *    on a real device works out of the box (same Wi-Fi); Android emulator
 *    falls back to 10.0.2.2;
 *  - web on localhost: docker backend at http://localhost:8000/api;
 *    web elsewhere: relative "/api" (the gateway proxies it to the backend);
 *  - The user can override the address at runtime (login screen,
 *    "Адрес сервера"); it is persisted in AsyncStorage and survives
 *    app restarts. Essential for release APKs on real devices.
 */

import { Platform } from "react-native";

import Constants from "expo-constants";

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "server_url";

/**
 * Native default: derive the backend address from the Expo dev-server host.
 *
 * In Expo Go the dev server runs on the developer machine, and its host
 * (e.g. "192.168.1.5:8081") is reachable from the phone on the same Wi-Fi.
 * So "http://192.168.1.5:8000/api" works out of the box — no manual setup.
 * Fallback chain:
 *  1. EXPO_PUBLIC_API_URL env var (explicit override);
 *  2. host derived from the dev server (Expo Go on a real device);
 *  3. 10.0.2.2 — Android emulator loopback to the host machine.
 */
function deriveNativeDefault(): string {
  const hostUri: string | undefined =
    (Constants.expoConfig as { hostUri?: string } | undefined)?.hostUri ??
    // Older SDKs expose it on manifest.debuggerHost
    ((Constants as unknown as { manifest?: { debuggerHost?: string } }).manifest
      ?.debuggerHost);
  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:8000/api`;
    }
  }
  return "http://10.0.2.2:8000/api";
}

/**
 * Web default:
 *  - on localhost ("npx expo start" + `w`) the page is served by Metro,
 *    which has no /api proxy — use the docker backend directly;
 *  - elsewhere (sandbox/production gateway) the same origin serves /api
 *    and proxies it to the backend — keep it relative.
 */
function deriveWebDefault(): string {
  const hostname =
    typeof window !== "undefined" ? window.location.hostname : "localhost";
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return "http://localhost:8000/api";
  }
  return "/api";
}

/** Build-time default (env var or platform-derived fallback). */
export function getDefaultApiBaseUrl(): string {
  return process.env.EXPO_PUBLIC_API_URL ??
    (Platform.OS === "web" ? deriveWebDefault() : deriveNativeDefault());
}

let baseUrl: string = getDefaultApiBaseUrl();
let loaded = false;

/** Current effective base URL. */
export function getApiBaseUrl(): string {
  return baseUrl;
}

/** Load the persisted override once on app start (before any API call). */
export async function loadApiBaseUrl(): Promise<string> {
  if (!loaded) {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) baseUrl = stored;
    } catch {
      // AsyncStorage unavailable — keep the default.
    }
    loaded = true;
  }
  return baseUrl;
}

/** Persist a new base URL; empty string resets to the build-time default. */
export async function saveApiBaseUrl(url: string): Promise<string> {
  const trimmed = url.trim().replace(/\/+$/, "");
  baseUrl = trimmed || getDefaultApiBaseUrl();
  loaded = true;
  try {
    if (trimmed) {
      await AsyncStorage.setItem(STORAGE_KEY, baseUrl);
    } else {
      await AsyncStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Best effort: in-memory value still applies for this session.
  }
  return baseUrl;
}
