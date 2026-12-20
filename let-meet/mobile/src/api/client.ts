/**
 * HTTP client for the Let's Meet backend.
 */

import { Platform } from "react-native";

import { getApiBaseUrl } from "./config";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
};

/** Current access token; set by the AuthProvider after login/restore. */
let accessToken: string | null = null;

export function setAuthToken(token: string | null) {
  accessToken = token;
}

/** Один HTTP-вызов без ретраев. */
async function rawRequest<T>(path: string, options: RequestOptions): Promise<T> {
  const { method = "GET", body, headers } = options;

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new ApiError(response.status, text || `Request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await rawRequest<T>(path, options);
  } catch (e) {
    // Веб: сервер рядом с приложением, попробуем поднять бэкенд (/api-heal)
    // и повторить запрос один раз. На нативе адрес задаёт пользователь —
    // чинить из приложения нечего, отдаём ошибку как есть.
    const isWeb =
      typeof Platform !== "undefined" && Platform.OS === "web";
    const networkDown =
      !(e instanceof ApiError) ||
      e.status === 502 ||
      e.status === 503 ||
      e.status >= 500;
    if (isWeb && networkDown) {
      try {
        await fetch("/api-heal", { cache: "no-store" });
      } catch {
        // heal не сработал — вернём исходную ошибку
      }
      return await rawRequest<T>(path, options);
    }
    throw e;
  }
}

/** Minimal typed helpers used across the app. */
export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),

  ping: () => request<{ status: string; app: string }>("/ping"),
  healthDb: () => request<{ status: string; database: string }>("/health/db"),
};
