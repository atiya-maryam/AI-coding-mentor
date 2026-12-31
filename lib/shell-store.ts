"use client";

import { useSyncExternalStore } from "react";

// Small facts a page publishes for the sidebar, such as the lab's solved count.
type Shell = { solved: string | null };
const initial: Shell = { solved: null };
let state: Shell = initial;
const listeners = new Set<() => void>();

export function setShell(patch: Partial<Shell>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useShell() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => initial,
  );
}
