/**
 * Auth API calls: register / login / refresh / me.
 */

import { ApiError, api } from "./client";
import type { SessionUser } from "../auth/sessionStorage";

export type TokenResponse = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: SessionUser;
};

export type RegisterPayload = {
  contact: string;
  name: string;
  password: string;
  avatar_color: string;
};

export const authApi = {
  register: (payload: RegisterPayload) =>
    api.post<TokenResponse>("/auth/register", payload),

  login: (contact: string, password: string) =>
    api.post<TokenResponse>("/auth/login", { contact, password }),

  refresh: (refreshToken: string) =>
    api.post<TokenResponse>("/auth/refresh", { refresh_token: refreshToken }),

  me: () => api.get<SessionUser>("/auth/me"),
};

export { ApiError };
