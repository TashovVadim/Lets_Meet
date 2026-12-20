/**
 * Users API: search users to invite.
 */

import { api } from "./client";
import type { SessionUser } from "../auth/sessionStorage";
import type { UserBrief } from "./meetings";

export type { UserBrief };

export type ProfileUpdatePayload = {
  name?: string;
  avatar_color?: string;
};

export type ProfileUser = SessionUser & { created_at?: string };

export const usersApi = {
  search: (q: string) => api.get<UserBrief[]>(`/users?q=${encodeURIComponent(q)}`),

  updateMe: (payload: ProfileUpdatePayload) =>
    api.patch<ProfileUser>("/users/me", payload),
};
