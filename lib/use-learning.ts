"use client";

import { useEffect, useState } from "react";
import { LocalStore, SupabaseStore, type LearningStore } from "./learning";
import { browserClient } from "./supabase/browser";
import { GUEST_COOKIE } from "./supabase/config";

export type Learner = { store: LearningStore; email: string | null };

let pending: Promise<Learner> | null = null;

async function resolve(): Promise<Learner> {
  const local = (): Learner => ({ store: new LocalStore(window.localStorage), email: null });
  const db = browserClient();
  if (!db) return local();
  try {
    const { data } = await db.auth.getUser();
    if (data.user) return { store: new SupabaseStore(db, data.user.id, data.user.email ?? null), email: data.user.email ?? null };
  } catch {
    // Offline or misconfigured: fall back to this browser's data.
  }
  return local();
}

export function learner() {
  pending ??= resolve();
  return pending;
}

const resets = new Set<() => void>();

/** Runs when the learner changes (sign in, sign out), so cached data is not shared. */
export function onLearnerReset(fn: () => void) {
  resets.add(fn);
  return () => void resets.delete(fn);
}

export function resetLearner() {
  pending = null;
  resets.forEach((fn) => fn());
}

export function useLearner() {
  const [value, setValue] = useState<Learner | null>(null);
  useEffect(() => {
    let live = true;
    void learner().then((v) => live && setValue(v));
    return () => {
      live = false;
    };
  }, []);
  return value;
}

export function setGuestCookie(on: boolean) {
  document.cookie = on
    ? `${GUEST_COOKIE}=1; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`
    : `${GUEST_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export async function signOut() {
  setGuestCookie(false);
  await browserClient()?.auth.signOut();
  resetLearner();
}
