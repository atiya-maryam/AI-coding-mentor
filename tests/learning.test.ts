import test from "node:test";
import assert from "node:assert/strict";
import { exercises } from "../lib/exercises";
import { attemptFromReport } from "../lib/attempts";
import { emptySnapshot, KEYS, LocalStore, type Snapshot } from "../lib/learning";
import { isProtected, safeNext } from "../lib/redirect";
import {
  continueLearning,
  dailyChallenge,
  dayKey,
  recentlySolved,
  streak,
  summarize,
  weakTopics,
  weeklyActivity,
} from "../lib/stats";

const day = (offset: number, hour = 10) => new Date(2026, 11, 25 + offset, hour);
const now = day(0, 15);
const [even, sum] = exercises;

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

test("safeNext keeps same-origin paths and rejects open redirects", () => {
  assert.equal(safeNext("/settings?tab=1#x"), "/settings?tab=1#x");
  for (const bad of [null, "", "https://evil.test", "//evil.test", "/\\evil.test", "javascript:alert(1)", "/a\nb", "x".repeat(600)]) {
    assert.equal(safeNext(bad), "/dashboard", String(bad));
  }
  assert.equal(isProtected("/dashboard"), true);
  assert.equal(isProtected("/settings/profile"), true);
  assert.equal(isProtected("/dashboards"), false);
  assert.equal(isProtected("/"), false);
});

test("streak counts consecutive local days and tolerates no activity yet today", () => {
  const days = new Set([dayKey(day(-1)), dayKey(day(-2)), dayKey(day(-4))]);
  assert.equal(streak(days, now), 2);
  days.add(dayKey(now));
  assert.equal(streak(days, now), 3);
  assert.equal(streak(new Set([dayKey(day(-2))]), now), 0);
  assert.equal(streak(new Set(), now), 0);
});

test("weekly activity covers the last 7 days and ignores older events", () => {
  const data = {
    attempts: [day(0), day(0), day(-6), day(-7)].map((d) => ({ ...attemptFromReport(even, { results: [] }, d).attempt })),
    chats: [{ language: "Python", at: day(-1).toISOString() }],
  };
  const week = weeklyActivity(data, now);
  assert.equal(week.length, 7);
  assert.equal(week[6].key, dayKey(now));
  assert.equal(week[6].attempts, 2);
  assert.equal(week[5].chats, 1);
  assert.equal(week[0].attempts, 1);
  assert.equal(week.reduce((s, d) => s + d.attempts, 0), 3);
});

test("attempts record the first failed case, errors and passes", () => {
  const failed = attemptFromReport(
    even,
    { results: [{ actual: "false", pass: false }, { actual: "false", pass: true }, { actual: "false", pass: false }, { actual: "true", pass: true }] },
    now,
  );
  assert.deepEqual(
    { ...failed.attempt, at: undefined },
    { exerciseId: "even", topic: "Conditions", passed: false, passedCases: 2, totalCases: 4, at: undefined },
  );
  assert.equal(failed.mistake?.input, "4");
  assert.equal(failed.mistake?.expected, "true");
  assert.equal(failed.mistake?.actual, "false");

  const crashed = attemptFromReport(even, { results: [], error: "Time limit reached." }, now);
  assert.equal(crashed.attempt.passedCases, 0);
  assert.equal(crashed.mistake?.error, "Time limit reached.");

  const passed = attemptFromReport(even, { results: even.cases.map(() => ({ actual: "x", pass: true })) }, now);
  assert.equal(passed.attempt.passed, true);
  assert.equal(passed.mistake, null);
});

test("weak topics list unsolved exercises with failures, worst first, with the last mistake", () => {
  const data: Snapshot = emptySnapshot();
  const fail = (ex: typeof even) => attemptFromReport(ex, { results: [{ actual: "0", pass: false }] }, now);
  for (const run of [fail(even), fail(sum), fail(sum)]) {
    data.attempts.push(run.attempt);
    if (run.mistake) data.mistakes.push(run.mistake);
  }
  const weak = weakTopics(data, exercises);
  assert.deepEqual(weak.map((w) => [w.topic, w.failures]), [["Loops", 2], ["Conditions", 1]]);
  assert.match(weak[0].lastMistake ?? "", /sumPositive\(\[2,-1,3\]\) returned 0, expected 5/);
  data.solved.push({ exerciseId: "sum", at: now.toISOString() });
  assert.deepEqual(weakTopics(data, exercises).map((w) => w.topic), ["Conditions"]);
});

test("daily challenge is stable for a day, prefers unsolved and falls back to review", () => {
  const a = dailyChallenge(exercises, new Set(), day(0, 1));
  const b = dailyChallenge(exercises, new Set(), day(0, 23));
  assert.equal(a?.exercise.id, b?.exercise.id);
  const solved = new Set(exercises.map((e) => e.id).filter((id) => id !== "word"));
  assert.equal(dailyChallenge(exercises, solved, now)?.exercise.id, "word");
  const all = dailyChallenge(exercises, new Set(exercises.map((e) => e.id)), now);
  assert.equal(all?.review, true);
});

test("continue learning resumes the last unsolved attempt, then the next unsolved exercise", () => {
  const data = emptySnapshot();
  assert.deepEqual(continueLearning(data, exercises), { exercise: even, started: false });
  data.attempts.push(attemptFromReport(sum, { results: [] }, now).attempt);
  assert.deepEqual(continueLearning(data, exercises), { exercise: sum, started: true });
  data.attempts.push(attemptFromReport(even, { results: even.cases.map(() => ({ actual: "x", pass: true })) }, now).attempt);
  data.solved = [{ exerciseId: "even", at: null }];
  // The last run was a pass on another exercise; earlier failed work still counts as started.
  assert.deepEqual(continueLearning(data, exercises), { exercise: sum, started: true });
  data.solved = exercises.map((e) => ({ exerciseId: e.id, at: null }));
  assert.equal(continueLearning(data, exercises), null);
});

test("recently solved sorts by date with undated legacy entries last", () => {
  const list = recentlySolved({
    solved: [
      { exerciseId: "even", at: null },
      { exerciseId: "sum", at: day(-3).toISOString() },
      { exerciseId: "word", at: day(-1).toISOString() },
    ],
  });
  assert.deepEqual(list.map((s) => s.exerciseId), ["word", "sum", "even"]);
});

test("an empty snapshot produces zeros, never invented numbers", () => {
  const s = summarize(emptySnapshot(), exercises, now);
  assert.equal(s.hasActivity, false);
  assert.equal(s.streak, 0);
  assert.equal(s.solvedCount, 0);
  assert.equal(s.attempts, 0);
  assert.equal(s.week.every((d) => d.attempts === 0 && d.chats === 0), true);
  assert.deepEqual(s.weak, []);
  assert.deepEqual(s.recent, []);
  assert.deepEqual(s.languages, []);
});

test("local store keeps the legacy solved list, records activity and survives corrupt data", async () => {
  const storage = memoryStorage();
  storage.setItem(KEYS.completed, JSON.stringify(["even"]));
  const store = new LocalStore(storage);
  let snap = await store.load();
  assert.deepEqual(snap.solved, [{ exerciseId: "even", at: null }]);

  const run = attemptFromReport(sum, { results: [{ actual: "4", pass: false }] }, now);
  await store.recordAttempt(run.attempt, run.mistake);
  await store.markSolved("sum", now.toISOString());
  await store.markSolved("sum", day(1).toISOString());
  await store.recordChat({ language: "Python", at: now.toISOString() });
  await store.saveSettings({ ...snap.settings, displayName: "Sara", theme: "dark" });

  snap = await store.load();
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.completed) ?? ""), ["even", "sum"]);
  assert.equal(snap.solved.find((s) => s.exerciseId === "sum")?.at, now.toISOString());
  assert.equal(snap.attempts.length, 1);
  assert.equal(snap.mistakes.length, 1);
  assert.equal(snap.chats[0].language, "Python");
  assert.equal(snap.settings.displayName, "Sara");
  assert.equal(snap.settings.theme, "dark");

  storage.setItem(KEYS.activity, "{not json");
  storage.setItem(KEYS.settings, JSON.stringify({ theme: "neon" }));
  snap = await new LocalStore(storage).load();
  assert.deepEqual(snap.attempts, []);
  assert.equal(snap.settings.theme, "system");
});

test("local store caps stored history", async () => {
  const storage = memoryStorage();
  const store = new LocalStore(storage);
  const run = attemptFromReport(even, { results: [] }, now);
  for (let i = 0; i < 520; i++) await store.recordAttempt(run.attempt, run.mistake);
  const snap = await store.load();
  assert.equal(snap.attempts.length, 500);
  assert.equal(snap.mistakes.length, 200);
});

test("longest streak finds the best run, across month boundaries", async () => {
  const { longestStreak } = await import("../lib/stats");
  const keys = [day(-10), day(-9), day(-8), day(-5), day(-4)].map(dayKey);
  assert.equal(longestStreak(new Set(keys)), 3);
  assert.equal(longestStreak(new Set(["2026-01-31", "2026-02-01", "2026-02-02"])), 3);
  assert.equal(longestStreak(new Set()), 0);
});

test("heatmap ends on today's week, counts activity and marks future days", async () => {
  const { heatmap } = await import("../lib/stats");
  const cells = heatmap(
    {
      attempts: [day(0), day(0), day(-1)].map((d) => attemptFromReport(even, { results: [] }, d).attempt),
      chats: Array.from({ length: 7 }, () => ({ language: "Go", at: day(-2).toISOString() })),
    },
    now,
  );
  assert.equal(cells.length, 84);
  const by = new Map(cells.map((c) => [c.key, c]));
  assert.deepEqual([by.get(dayKey(now))?.count, by.get(dayKey(now))?.level], [2, 2]);
  assert.equal(by.get(dayKey(day(-1)))?.level, 1);
  assert.equal(by.get(dayKey(day(-2)))?.level, 4);
  assert.equal(new Date(cells[0].key + "T12:00").getDay(), 0);
  assert.equal(cells.filter((c) => c.future).length, 6 - now.getDay());
  assert.equal(cells.filter((c) => c.count > 0).length, 3);
});

test("achievements are earned only from recorded activity", async () => {
  const { achievements } = await import("../lib/stats");
  const data = emptySnapshot();
  assert.equal(achievements(data, exercises).some((a) => a.earned), false);
  data.attempts.push(attemptFromReport(even, { results: [] }, now).attempt);
  data.solved.push({ exerciseId: "even", at: now.toISOString() });
  const earned = achievements(data, exercises).filter((a) => a.earned).map((a) => a.id);
  assert.deepEqual(earned, ["first-run", "first-solve", "comeback"]);
  data.solved = exercises.map((e) => ({ exerciseId: e.id, at: null }));
  for (let i = 0; i < 3; i++) data.chats.push({ language: "Py", at: day(-i).toISOString() });
  for (let i = 0; i < 7; i++) data.chats.push({ language: "Py", at: day(0).toISOString() });
  assert.deepEqual(
    achievements(data, exercises).filter((a) => !a.earned).map((a) => a.id),
    [],
  );
});
