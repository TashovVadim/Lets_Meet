/**
 * Auth context: session state, login/register/logout, token persistence
 * and silent refresh on app start.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";

import { ApiError, authApi, type RegisterPayload } from "../api/auth";
import { setAuthToken } from "../api/client";
import { loadApiBaseUrl } from "../api/config";
import { sessionStorage, type SessionUser } from "./sessionStorage";

type AuthContextValue = {
  user: SessionUser | null;
  loading: boolean;
  signIn: (contact: string, password: string) => Promise<void>;
  signUp: (payload: RegisterPayload) => Promise<void>;
  signOut: () => Promise<void>;
  /** Replace the stored user (e.g. after a profile update). */
  updateUser: (user: SessionUser) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback(
    async (data: {
      access_token: string;
      refresh_token: string;
      user: SessionUser;
    }) => {
      setAuthToken(data.access_token);
      await sessionStorage.save(
        data.access_token,
        data.refresh_token,
        data.user
      );
      setUser(data.user);
    },
    []
  );

  // Restore session on app start; fall back to refresh token if the
  // access token expired.
  useEffect(() => {
    (async () => {
      try {
        // Restore the user-configured server address before any API call.
        await loadApiBaseUrl();

        const [storedAccess, storedRefresh, storedUser] = await Promise.all([
          sessionStorage.getAccessToken(),
          sessionStorage.getRefreshToken(),
          sessionStorage.getUser(),
        ]);
        if (!storedAccess || !storedUser) return;

        setAuthToken(storedAccess);
        try {
          const fresh = await authApi.me();
          setUser(fresh);
          await sessionStorage.save(storedAccess, storedRefresh ?? "", fresh);
        } catch (err) {
          if (err instanceof ApiError && err.status === 401 && storedRefresh) {
            try {
              const refreshed = await authApi.refresh(storedRefresh);
              await applySession(refreshed);
            } catch {
              setAuthToken(null);
              await sessionStorage.clear();
            }
          } else {
            setAuthToken(null);
            await sessionStorage.clear();
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [applySession]);

  const signIn = useCallback(
    async (contact: string, password: string) => {
      const data = await authApi.login(contact, password);
      await applySession(data);
    },
    [applySession]
  );

  const signUp = useCallback(
    async (payload: RegisterPayload) => {
      const data = await authApi.register(payload);
      await applySession(data);
    },
    [applySession]
  );

  const signOut = useCallback(async () => {
    setAuthToken(null);
    await sessionStorage.clear();
    setUser(null);
  }, []);

  const updateUser = useCallback(async (next: SessionUser) => {
    await sessionStorage.saveUser(next);
    setUser(next);
  }, []);

  const value = useMemo(
    () => ({ user, loading, signIn, signUp, signOut, updateUser }),
    [user, loading, signIn, signUp, signOut, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
