"use client";

import { useSyncExternalStore } from "react";

/** on: follows your work. min: small Pip docked in the sidebar or top bar. off: hidden. */
export type CompanionMode = "on" | "min" | "off";
export const COMPANION_KEY = "mentor.companion.v1";

let mode: CompanionMode | null = null;
const listeners = new Set<() => void>();

function read(): CompanionMode {
  try {
    const v = localStorage.getItem(COMPANION_KEY);
    return v === "min" || v === "off" ? v : "on";
  } catch {
    return "on";
  }
}

export function setCompanionMode(next: CompanionMode) {
  mode = next;
  try {
    localStorage.setItem(COMPANION_KEY, next);
  } catch {
    // Still applies for this page.
  }
  listeners.forEach((l) => l());
}

export function useCompanionMode(): CompanionMode {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => (mode ??= read()),
    () => "on",
  );
}
