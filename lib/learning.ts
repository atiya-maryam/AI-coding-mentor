import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { profileSchema, sessionSchema, type ChatMessage, type Session } from "./types";

export const themeSchema = z.enum(["light", "dark", "system"]);
export type Theme = z.infer<typeof themeSchema>;

export const settingsSchema = z.object({
  displayName: z.string().trim().max(60).default(""),
  language: profileSchema.shape.language.default("JavaScript"),
  skillLevel: profileSchema.shape.skillLevel.default("beginner"),
  explainIn: z.enum(["auto", "english", "roman-urdu", "urdu"]).default("auto"),
  theme: themeSchema.default("system"),
});
export type Settings = z.infer<typeof settingsSchema>;
export const defaultSettings: Settings = settingsSchema.parse({});

const iso = z.string().datetime({ offset: true });
const short = z.string().max(500).optional();
const attemptSchema = z.object({
  exerciseId: z.string().max(40),
  topic: z.string().max(40),
  passed: z.boolean(),
  passedCases: z.number().int().min(0),
  totalCases: z.number().int().min(1),
  at: iso,
});
const mistakeSchema = z.object({
  exerciseId: z.string().max(40),
  topic: z.string().max(40),
  input: short,
  expected: short,
  actual: short,
  error: short,
  at: iso,
});
const chatSchema = z.object({ language: z.string().max(40), at: iso });

export type Attempt = z.infer<typeof attemptSchema>;
export type Mistake = z.infer<typeof mistakeSchema>;
export type ChatActivity = z.infer<typeof chatSchema>;
/** `at` is null for exercises solved before solve dates were recorded. */
export type Solved = { exerciseId: string; at: string | null };
export type Snapshot = {
  attempts: Attempt[];
  mistakes: Mistake[];
  chats: ChatActivity[];
  solved: Solved[];
  settings: Settings;
};
export const emptySnapshot = (): Snapshot => ({
  attempts: [],
  mistakes: [],
  chats: [],
  solved: [],
  settings: { ...defaultSettings },
});

export interface LearningStore {
  readonly kind: "guest" | "account";
  load(): Promise<Snapshot>;
  recordAttempt(attempt: Attempt, mistake: Mistake | null): Promise<void>;
  markSolved(exerciseId: string, at: string): Promise<void>;
  recordChat(activity: ChatActivity): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  loadChat(): Promise<Session | null>;
  /** `replaceLast` drops the previous question and reply first (regenerate). */
  appendChat(session: Session, added: ChatMessage[], replaceLast?: boolean): Promise<void>;
  clearChat(): Promise<void>;
  /** Saved conversations, newest first. Guests have none. */
  listChats(): Promise<ChatSummary[]>;
  openChat(id: string): Promise<Session | null>;
  /** Keep the current conversation in history and start the next one fresh. */
  newChat(): Promise<void>;
  readonly currentChatId: string | null;
  /** The name the learner entered. Empty when they have not given one. */
  getDisplayName(): Promise<string>;
  setDisplayName(name: string): Promise<void>;
}

/** sessionStorage key for the current guest conversation in this tab. */
export const TAB_SESSION = "mentor.tab.v1";

export const goalTitles: Record<string, string> = {
  concept: "Learn a concept",
  project: "Build a project",
  debug: "Debug code",
  interview: "Interview prep",
};

export type ChatSummary = { id: string; language: string; goal: string; topic?: string; updatedAt: string };

// ---------- Guest store (this browser only) ----------

export const KEYS = {
  completed: "mentor.completed.v1",
  activity: "mentor.activity.v1",
  settings: "mentor.settings.v1",
} as const;
const LIMIT = { attempts: 500, mistakes: 200, chats: 500 };

const activitySchema = z.object({
  attempts: z.array(attemptSchema).catch([]),
  mistakes: z.array(mistakeSchema).catch([]),
  chats: z.array(chatSchema).catch([]),
  solvedAt: z.record(z.string(), iso).catch({}),
});
type Activity = z.infer<typeof activitySchema>;

type KeyValue = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function readJson(storage: KeyValue, key: string): unknown {
  try {
    return JSON.parse(storage.getItem(key) || "null");
  } catch {
    return null;
  }
}

export class LocalStore implements LearningStore {
  readonly kind = "guest" as const;
  constructor(private storage: KeyValue) {}

  private activity(): Activity {
    const parsed = activitySchema.safeParse(readJson(this.storage, KEYS.activity) ?? {});
    return parsed.success ? parsed.data : { attempts: [], mistakes: [], chats: [], solvedAt: {} };
  }
  private write(activity: Activity) {
    this.storage.setItem(KEYS.activity, JSON.stringify(activity));
  }
  private completed(): string[] {
    const ids = readJson(this.storage, KEYS.completed);
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  }

  async load(): Promise<Snapshot> {
    const activity = this.activity();
    const settings = settingsSchema.safeParse(readJson(this.storage, KEYS.settings) ?? {});
    return {
      attempts: activity.attempts,
      mistakes: activity.mistakes,
      chats: activity.chats,
      solved: this.completed().map((exerciseId) => ({
        exerciseId,
        at: activity.solvedAt[exerciseId] ?? null,
      })),
      settings: settings.success ? settings.data : { ...defaultSettings },
    };
  }
  async recordAttempt(attempt: Attempt, mistake: Mistake | null) {
    const activity = this.activity();
    activity.attempts = [...activity.attempts, attempt].slice(-LIMIT.attempts);
    if (mistake) activity.mistakes = [...activity.mistakes, mistake].slice(-LIMIT.mistakes);
    this.write(activity);
  }
  async markSolved(exerciseId: string, at: string) {
    const ids = this.completed();
    if (!ids.includes(exerciseId)) this.storage.setItem(KEYS.completed, JSON.stringify([...ids, exerciseId]));
    const activity = this.activity();
    activity.solvedAt[exerciseId] ??= at;
    this.write(activity);
  }
  async recordChat(activity: ChatActivity) {
    const current = this.activity();
    current.chats = [...current.chats, activity].slice(-LIMIT.chats);
    this.write(current);
  }
  async saveSettings(settings: Settings) {
    this.storage.setItem(KEYS.settings, JSON.stringify(settingsSchema.parse(settings)));
  }
  // Guest chats live in session storage, handled by the workspace.
  async loadChat() {
    return null;
  }
  async appendChat() {}
  async clearChat() {}
  async listChats() {
    return [];
  }
  async openChat() {
    return null;
  }
  async newChat() {}
  readonly currentChatId = null;
  private settings(): Settings {
    const parsed = settingsSchema.safeParse(readJson(this.storage, KEYS.settings) ?? {});
    return parsed.success ? parsed.data : { ...defaultSettings };
  }
  async getDisplayName() {
    return this.settings().displayName;
  }
  // Stored with the guest's other settings in this browser only.
  async setDisplayName(name: string) {
    await this.saveSettings({ ...this.settings(), displayName: name });
  }
}

// ---------- Account store (Supabase, protected by RLS) ----------

type Row = Record<string, unknown>;
const check = <T>(result: { data: T; error: { message: string } | null }) => {
  if (result.error) throw new Error(result.error.message);
  return result.data;
};
const clip = (value: string | undefined) => (value === undefined ? null : value.slice(0, 500));

export class SupabaseStore implements LearningStore {
  readonly kind = "account" as const;
  private sessionId: string | null = null;
  constructor(
    private db: SupabaseClient,
    readonly userId: string,
    readonly email: string | null,
  ) {}

  async load(): Promise<Snapshot> {
    const since = new Date(Date.now() - 120 * 864e5).toISOString();
    const [profile, attempts, mistakes, solved, chats] = await Promise.all([
      this.db.from("profiles").select("*").eq("id", this.userId).maybeSingle(),
      this.db
        .from("exercise_attempts")
        .select("exercise_id, topic, passed, passed_cases, total_cases, created_at")
        .gte("created_at", since)
        .order("created_at")
        .limit(1000),
      this.db
        .from("mistakes")
        .select("exercise_id, topic, input, expected, actual, error, created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      this.db.from("learning_progress").select("exercise_id, solved_at"),
      this.db
        .from("chat_messages")
        .select("created_at, chat_sessions(language)")
        .eq("role", "user")
        .gte("created_at", since)
        .limit(1000),
    ]);
    const p = check(profile) as Row | null;
    const settings = settingsSchema.safeParse({
      displayName: p?.display_name ?? "",
      language: p?.language ?? undefined,
      skillLevel: p?.skill_level ?? undefined,
      explainIn: p?.explain_in ?? undefined,
      theme: p?.theme ?? undefined,
    });
    const text = (v: unknown) => (typeof v === "string" ? v : undefined);
    const time = (v: unknown) => new Date(String(v)).toISOString();
    return {
      settings: settings.success ? settings.data : { ...defaultSettings },
      attempts: (check(attempts) as Row[]).map((r) => ({
        exerciseId: String(r.exercise_id),
        topic: String(r.topic),
        passed: Boolean(r.passed),
        passedCases: Number(r.passed_cases),
        totalCases: Number(r.total_cases),
        at: time(r.created_at),
      })),
      mistakes: (check(mistakes) as Row[]).reverse().map((r) => ({
        exerciseId: String(r.exercise_id),
        topic: String(r.topic),
        input: text(r.input),
        expected: text(r.expected),
        actual: text(r.actual),
        error: text(r.error),
        at: time(r.created_at),
      })),
      solved: (check(solved) as Row[]).map((r) => ({
        exerciseId: String(r.exercise_id),
        at: time(r.solved_at),
      })),
      chats: (check(chats) as Row[]).map((r) => {
        const session = r.chat_sessions as Row | Row[] | null;
        const one = Array.isArray(session) ? session[0] : session;
        return { language: String(one?.language ?? "Unknown"), at: time(r.created_at) };
      }),
    };
  }

  async recordAttempt(attempt: Attempt, mistake: Mistake | null) {
    check(
      await this.db.from("exercise_attempts").insert({
        exercise_id: attempt.exerciseId,
        topic: attempt.topic,
        passed: attempt.passed,
        passed_cases: attempt.passedCases,
        total_cases: attempt.totalCases,
      }),
    );
    if (mistake) {
      check(
        await this.db.from("mistakes").insert({
          exercise_id: mistake.exerciseId,
          topic: mistake.topic,
          input: clip(mistake.input),
          expected: clip(mistake.expected),
          actual: clip(mistake.actual),
          error: clip(mistake.error),
        }),
      );
    }
  }
  async markSolved(exerciseId: string) {
    check(
      await this.db
        .from("learning_progress")
        .upsert({ exercise_id: exerciseId }, { onConflict: "user_id,exercise_id", ignoreDuplicates: true }),
    );
  }
  // Chat activity is derived from stored chat messages.
  async recordChat() {}

  async saveSettings(settings: Settings) {
    const s = settingsSchema.parse(settings);
    check(
      await this.db.from("profiles").upsert({
        id: this.userId,
        display_name: s.displayName || null,
        language: s.language,
        skill_level: s.skillLevel,
        explain_in: s.explainIn,
        theme: s.theme,
      }),
    );
  }

  get currentChatId() {
    return this.sessionId;
  }

  async getDisplayName() {
    const row = check(
      await this.db.from("profiles").select("display_name").eq("id", this.userId).maybeSingle(),
    ) as Row | null;
    return typeof row?.display_name === "string" ? row.display_name : "";
  }

  // Stored in the account's Supabase profile, separate from any guest data.
  async setDisplayName(name: string) {
    check(await this.db.from("profiles").upsert({ id: this.userId, display_name: name || null }));
  }

  async listChats(): Promise<ChatSummary[]> {
    const rows = check(
      await this.db
        .from("chat_sessions")
        .select("id, language, goal, profile, updated_at")
        .order("updated_at", { ascending: false })
        .limit(30),
    ) as Row[];
    return rows.map((r) => {
      const p = r.profile as Row | null;
      return {
        id: String(r.id),
        language: String(r.language),
        goal: String(r.goal),
        topic: typeof p?.customGoal === "string" && p.customGoal ? p.customGoal : undefined,
        updatedAt: new Date(String(r.updated_at)).toISOString(),
      };
    });
  }

  async openChat(id: string) {
    return this.loadChat(id);
  }

  async newChat() {
    this.sessionId = null;
  }

  async loadChat(id?: string): Promise<Session | null> {
    const base = this.db.from("chat_sessions").select("id, profile");
    const latest = check(
      id
        ? await base.eq("id", id).limit(1).maybeSingle()
        : await base.order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    ) as Row | null;
    if (!latest) return null;
    const rows = check(
      await this.db
        .from("chat_messages")
        .select("role, content, code_snippet")
        .eq("session_id", latest.id)
        .order("id", { ascending: false })
        .limit(60),
    ) as Row[];
    const messages = rows.reverse().map((r) =>
      r.role === "user"
        ? { role: "user", content: r.content, codeSnippet: r.code_snippet ?? undefined }
        : { role: "mentor", content: r.content },
    );
    // Keep whole pairs only, starting with a question.
    if (messages[0]?.role === "mentor") messages.shift();
    if (messages.length % 2) messages.pop();
    const parsed = sessionSchema.safeParse({ profile: latest.profile, messages });
    if (!parsed.success) return null;
    this.sessionId = String(latest.id);
    return parsed.data;
  }

  async appendChat(session: Session, added: ChatMessage[], replaceLast = false) {
    if (replaceLast && this.sessionId) {
      const last = check(
        await this.db
          .from("chat_messages")
          .select("id")
          .eq("session_id", this.sessionId)
          .order("id", { ascending: false })
          .limit(2),
      ) as Row[];
      if (last.length) {
        check(await this.db.from("chat_messages").delete().in("id", last.map((r) => r.id)));
      }
    }
    if (!this.sessionId) {
      const created = check(
        await this.db
          .from("chat_sessions")
          .insert({ language: session.profile.language, goal: session.profile.goal, profile: session.profile })
          .select("id")
          .single(),
      ) as Row;
      this.sessionId = String(created.id);
    } else {
      check(await this.db.from("chat_sessions").update({ profile: session.profile }).eq("id", this.sessionId));
    }
    check(
      await this.db.from("chat_messages").insert(
        added.map((m) => ({
          session_id: this.sessionId,
          role: m.role,
          content: m.content,
          code_snippet: m.role === "user" ? (m.codeSnippet ?? null) : null,
        })),
      ),
    );
  }

  // Clearing starts a new conversation. Old messages are deleted.
  async clearChat() {
    if (this.sessionId) check(await this.db.from("chat_sessions").delete().eq("id", this.sessionId));
    this.sessionId = null;
  }
}
