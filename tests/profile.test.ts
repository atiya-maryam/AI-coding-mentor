import test from "node:test";
import assert from "node:assert/strict";
import { cleanName, initials } from "../lib/names";
import { KEYS, LocalStore } from "../lib/learning";
import { exerciseProgress } from "../lib/stats";
import { attemptFromReport } from "../lib/attempts";
import { exercises } from "../lib/exercises";
import { isProtected } from "../lib/redirect";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

test("initials come from the first and last word, in any script", () => {
  assert.equal(initials("Maryam"), "M");
  assert.equal(initials("  sara   khan "), "SK");
  assert.equal(initials("Ali Raza Shah"), "AS");
  assert.equal(initials("عائشہ"), "ع");
  assert.equal(initials(""), "");
  assert.equal(initials("   "), "");
});

test("names are trimmed, whitespace-collapsed and limited to 60 characters", () => {
  assert.equal(cleanName("  Sara \n  Khan  "), "Sara Khan");
  assert.equal(cleanName("x".repeat(80)).length, 60);
});

test("a guest's name is saved in localStorage with their other settings", async () => {
  const storage = memoryStorage();
  const store = new LocalStore(storage);
  assert.equal(await store.getDisplayName(), "");
  await store.saveSettings({ displayName: "", language: "Go", skillLevel: "advanced", explainIn: "urdu", theme: "dark" });
  await store.setDisplayName("Sara");
  assert.equal(await new LocalStore(storage).getDisplayName(), "Sara");
  const saved = JSON.parse(storage.getItem(KEYS.settings) ?? "{}");
  assert.deepEqual(saved, { displayName: "Sara", language: "Go", skillLevel: "advanced", explainIn: "urdu", theme: "dark" });
});

test("exercise progress counts runs, best result and status from recorded attempts", () => {
  const [even, sum] = exercises;
  const now = new Date(2026, 11, 27, 10);
  const fail = attemptFromReport(even, { results: [{ actual: "x", pass: true }, { actual: "x", pass: false }] }, now).attempt;
  const pass = attemptFromReport(even, { results: even.cases.map(() => ({ actual: "x", pass: true })) }, now).attempt;
  const rows = exerciseProgress(
    { attempts: [fail, pass, attemptFromReport(sum, { results: [] }, now).attempt], solved: [{ exerciseId: "even", at: now.toISOString() }] },
    exercises,
  );
  assert.deepEqual(
    rows.map((r) => [r.exercise.id, r.attempts, r.passes, r.best, r.status]),
    [
      ["even", 2, 1, 4, "solved"],
      ["sum", 1, 0, 0, "in-progress"],
      ["word", 0, 0, 0, "not-started"],
    ],
  );
  assert.equal(rows[0].solvedAt, now.toISOString());
  assert.equal(rows[2].lastAt, null);
});

test("progress and history pages are protected like the dashboard", () => {
  assert.equal(isProtected("/progress"), true);
  assert.equal(isProtected("/history"), true);
  assert.equal(isProtected("/mentor"), false);
});
