import type { Exercise } from "./exercises";
import type { Snapshot } from "./learning";

const DAY = 864e5;

// Calendar day in the learner's local time zone.
export function dayKey(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
const shift = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);

export function activeDays(data: Pick<Snapshot, "attempts" | "chats">) {
  return new Set([...data.attempts, ...data.chats].map((item) => dayKey(new Date(item.at))));
}

// Consecutive active days ending today, or yesterday if today has no activity yet.
export function streak(days: Set<string>, now: Date) {
  let cursor = days.has(dayKey(now)) ? now : shift(now, -1);
  let count = 0;
  while (days.has(dayKey(cursor))) {
    count++;
    cursor = shift(cursor, -1);
  }
  return count;
}

export type DayActivity = { key: string; label: string; attempts: number; chats: number };

export function weeklyActivity(data: Pick<Snapshot, "attempts" | "chats">, now: Date): DayActivity[] {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = shift(now, i - 6);
    return {
      key: dayKey(date),
      label: date.toLocaleDateString("en", { weekday: "short" }),
      attempts: 0,
      chats: 0,
    };
  });
  const index = new Map(days.map((d, i) => [d.key, i]));
  for (const a of data.attempts) {
    const i = index.get(dayKey(new Date(a.at)));
    if (i !== undefined) days[i].attempts++;
  }
  for (const c of data.chats) {
    const i = index.get(dayKey(new Date(c.at)));
    if (i !== undefined) days[i].chats++;
  }
  return days;
}

export type TopicProgress = { topic: string; solved: number; total: number };

export function topicProgress(solvedIds: Set<string>, exercises: Exercise[]): TopicProgress[] {
  const topics = new Map<string, TopicProgress>();
  for (const ex of exercises) {
    const row = topics.get(ex.topic) ?? { topic: ex.topic, solved: 0, total: 0 };
    row.total++;
    if (solvedIds.has(ex.id)) row.solved++;
    topics.set(ex.topic, row);
  }
  return [...topics.values()];
}

export function chatLanguages(data: Pick<Snapshot, "chats">) {
  const counts = new Map<string, number>();
  for (const c of data.chats) counts.set(c.language, (counts.get(c.language) ?? 0) + 1);
  return [...counts.entries()]
    .map(([language, questions]) => ({ language, questions }))
    .sort((a, b) => b.questions - a.questions || a.language.localeCompare(b.language));
}

export type WeakTopic = {
  topic: string;
  exerciseId: string;
  failures: number;
  lastMistake?: string;
};

// Topics with failed runs on exercises that are still unsolved.
export function weakTopics(data: Snapshot, exercises: Exercise[]): WeakTopic[] {
  const solved = new Set(data.solved.map((s) => s.exerciseId));
  const result: WeakTopic[] = [];
  for (const ex of exercises) {
    if (solved.has(ex.id)) continue;
    const failures = data.attempts.filter((a) => a.exerciseId === ex.id && !a.passed).length;
    if (!failures) continue;
    const mistake = data.mistakes.filter((m) => m.exerciseId === ex.id).at(-1);
    const lastMistake = mistake
      ? mistake.error ||
        (mistake.input !== undefined
          ? `${ex.name}(${mistake.input}) returned ${mistake.actual}, expected ${mistake.expected}`
          : undefined)
      : undefined;
    result.push({ topic: ex.topic, exerciseId: ex.id, failures, lastMistake });
  }
  return result.sort((a, b) => b.failures - a.failures);
}

export function recentlySolved(data: Pick<Snapshot, "solved">, limit = 5) {
  return [...data.solved]
    .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""))
    .slice(0, limit);
}

// The same exercise for everyone on a given day, preferring ones not yet solved.
export function dailyChallenge(exercises: Exercise[], solvedIds: Set<string>, now: Date) {
  if (!exercises.length) return null;
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
  const open = exercises.filter((ex) => !solvedIds.has(ex.id));
  const pool = open.length ? open : exercises;
  return { exercise: pool[day % pool.length], review: !open.length };
}

export function continueLearning(data: Snapshot, exercises: Exercise[]) {
  const solved = new Set(data.solved.map((s) => s.exerciseId));
  const last = data.attempts.at(-1);
  const recent = last && !solved.has(last.exerciseId) && exercises.find((e) => e.id === last.exerciseId);
  if (recent) return { exercise: recent, started: true };
  const next = exercises.find((e) => !solved.has(e.id));
  if (!next) return null;
  return { exercise: next, started: data.attempts.some((a) => a.exerciseId === next.id) };
}

export function summarize(data: Snapshot, exercises: Exercise[], now: Date) {
  const solvedIds = new Set(data.solved.map((s) => s.exerciseId));
  return {
    hasActivity: data.attempts.length + data.chats.length + data.solved.length > 0,
    streak: streak(activeDays(data), now),
    week: weeklyActivity(data, now),
    topics: topicProgress(solvedIds, exercises),
    languages: chatLanguages(data),
    weak: weakTopics(data, exercises),
    recent: recentlySolved(data),
    daily: dailyChallenge(exercises, solvedIds, now),
    next: continueLearning(data, exercises),
    solvedCount: exercises.filter((e) => solvedIds.has(e.id)).length,
    bestStreak: longestStreak(activeDays(data)),
    heat: heatmap(data, now),
    badges: achievements(data, exercises),
    passRate: data.attempts.length
      ? Math.round((data.attempts.filter((a) => a.passed).length / data.attempts.length) * 100)
      : null,
    attempts: data.attempts.length,
  };
}

export function longestStreak(days: Set<string>) {
  const sorted = [...days].sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of sorted) {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d, 12);
    run = prev && dayKey(shift(prev, 1)) === key ? run + 1 : 1;
    best = Math.max(best, run);
    prev = date;
  }
  return best;
}

export type HeatCell = { key: string; count: number; level: 0 | 1 | 2 | 3 | 4; future: boolean };

// Columns are weeks starting Sunday; the last column holds today.
export function heatmap(data: Pick<Snapshot, "attempts" | "chats">, now: Date, weeks = 12): HeatCell[] {
  const counts = new Map<string, number>();
  for (const item of [...data.attempts, ...data.chats]) {
    const key = dayKey(new Date(item.at));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const start = shift(now, -(weeks - 1) * 7 - now.getDay());
  const today = dayKey(now);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const key = dayKey(shift(start, i));
    const count = counts.get(key) ?? 0;
    const level = count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4;
    return { key, count, level, future: key > today };
  });
}

export type Achievement = { id: string; title: string; detail: string; earned: boolean };

export function achievements(data: Snapshot, exercises: Exercise[]): Achievement[] {
  const solved = new Set(data.solved.map((s) => s.exerciseId));
  const best = longestStreak(activeDays(data));
  const comeback = exercises.some(
    (e) => solved.has(e.id) && data.attempts.some((a) => a.exerciseId === e.id && !a.passed),
  );
  const all = exercises.length > 0 && exercises.every((e) => solved.has(e.id));
  return [
    { id: "first-run", title: "First run", detail: "Run tests in the lab", earned: data.attempts.length > 0 },
    { id: "first-solve", title: "First solve", detail: "Pass every case once", earned: solved.size > 0 },
    { id: "comeback", title: "Comeback", detail: "Solve after a failed run", earned: comeback },
    { id: "curious", title: "Curious mind", detail: "Ask the mentor 10 questions", earned: data.chats.length >= 10 },
    { id: "streak-3", title: "On a roll", detail: "Practice 3 days in a row", earned: best >= 3 },
    { id: "all-clear", title: "All clear", detail: "Solve every lab exercise", earned: all },
  ];
}

export type ExerciseRow = {
  exercise: Exercise;
  attempts: number;
  passes: number;
  /** Most cases passed in a single run. */
  best: number;
  solvedAt: string | null;
  lastAt: string | null;
  status: "solved" | "in-progress" | "not-started";
};

export function exerciseProgress(data: Pick<Snapshot, "attempts" | "solved">, exercises: Exercise[]): ExerciseRow[] {
  const solved = new Map(data.solved.map((s) => [s.exerciseId, s.at]));
  return exercises.map((exercise) => {
    const runs = data.attempts.filter((a) => a.exerciseId === exercise.id);
    const isSolved = solved.has(exercise.id);
    return {
      exercise,
      attempts: runs.length,
      passes: runs.filter((r) => r.passed).length,
      best: runs.reduce((m, r) => Math.max(m, r.passedCases), 0),
      solvedAt: solved.get(exercise.id) ?? null,
      lastAt: runs.at(-1)?.at ?? null,
      status: isSolved ? "solved" : runs.length ? "in-progress" : "not-started",
    };
  });
}
