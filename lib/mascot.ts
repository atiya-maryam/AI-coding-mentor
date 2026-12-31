"use client";

import { useSyncExternalStore } from "react";

export type Mood = "idle" | "wave" | "typing" | "thinking" | "curious" | "celebrate";

let mood: Mood = "idle";
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

/**
 * Sets the shared mascot mood. Transient moods (wave, curious, celebrate)
 * fall back to idle after `holdMs`; thinking lasts until the next call.
 */
export function setMood(next: Mood, holdMs = next === "thinking" ? 0 : 2600) {
  clearTimeout(timer);
  if (mood !== next) {
    mood = next;
    listeners.forEach((l) => l());
  }
  if (holdMs > 0) timer = setTimeout(() => setMood("idle", 0), holdMs);
}

export function currentMood(): Mood {
  return mood;
}

export function useMood(): Mood {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => mood,
    () => "idle",
  );
}
