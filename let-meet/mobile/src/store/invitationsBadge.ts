/**
 * Крошечный стор для бейджа непринятых приглашений на табе.
 * Обновляется экраном «Приглашения» при загрузке/ответах.
 */

import { useSyncExternalStore } from "react";

let count = 0;
const listeners = new Set<() => void>();

export const invitationsBadge = {
  get: () => count,
  set: (next: number) => {
    if (next !== count) {
      count = Math.max(0, next);
      listeners.forEach((listener) => listener());
    }
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useInvitationsBadge(): number {
  return useSyncExternalStore(invitationsBadge.subscribe, invitationsBadge.get);
}
