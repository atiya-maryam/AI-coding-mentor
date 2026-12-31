"use client";

import { useEffect, useSyncExternalStore } from "react";
import { learner, onLearnerReset } from "./use-learning";
import { cleanName } from "./names";

export type Profile = { name: string; ready: boolean };

const empty: Profile = { name: "", ready: false };
let state: Profile = empty;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: Profile) {
  state = next;
  listeners.forEach((l) => l());
}

// A different learner must never see the previous learner's name.
onLearnerReset(() => {
  loading = null;
  set(empty);
});

/** Loads the name from the current store: localStorage for guests, Supabase for accounts. */
export function loadProfile(force = false) {
  if (!loading || force) {
    loading = learner()
      .then(({ store }) => store.getDisplayName())
      .then(
        (name) => set({ name: cleanName(name), ready: true }),
        () => set({ name: "", ready: true }),
      );
  }
  return loading;
}

export async function saveDisplayName(raw: string) {
  const name = cleanName(raw);
  const { store } = await learner();
  await store.setDisplayName(name);
  loading = Promise.resolve();
  set({ name, ready: true });
}

export function useProfile() {
  const profile = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => empty,
  );
  useEffect(() => {
    void loadProfile();
  }, []);
  return profile;
}
