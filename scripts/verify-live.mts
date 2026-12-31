// Live checks against real Gemini and Supabase. Run: npm run verify:live
// Reads .env.local. Never prints keys. Exits non-zero if a configured service fails.
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { readEvents } from "../lib/ask-mentor";
import type { ChatRequest } from "../lib/types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const base = process.env.VERIFY_BASE_URL || "http://localhost:3001";
let failures = 0;
const report = (ok: boolean, name: string, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` - ${detail}` : ""}`);
};
const skip = (name: string, why: string) => console.log(`SKIP  ${name} - ${why}`);

async function ask(request: ChatRequest, stopAfterFirst = false) {
  const controller = new AbortController();
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(request),
    signal: controller.signal,
  });
  if (!res.ok || !res.body) return { status: res.status, text: "", chunks: 0 };
  let text = "";
  let chunks = 0;
  try {
    for await (const e of readEvents(res.body)) {
      if (e.delta) {
        text += e.delta;
        chunks++;
        if (stopAfterFirst) {
          controller.abort();
          break;
        }
      }
      if (e.error) throw new Error(e.error);
    }
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  }
  return { status: res.status, text, chunks };
}

const profile = (explainIn: ChatRequest["profile"]["explainIn"]): ChatRequest["profile"] => ({
  language: "Python",
  skillLevel: "beginner",
  goal: "concept",
  explainIn,
});
const one = (explainIn: ChatRequest["profile"]["explainIn"], content: string): ChatRequest => ({
  profile: profile(explainIn),
  mode: "coach",
  messages: [{ role: "user", content }],
});

async function gemini() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return skip("Gemini", "GEMINI_API_KEY is empty in .env.local");
  const arabic = /[\u0600-\u06FF]/;
  try {
    const en = await ask(one("english", "In two sentences, what is a variable?"));
    report(en.status === 200 && en.text.length > 20 && !arabic.test(en.text), "English reply streams", `${en.chunks} chunks`);
    const ur = await ask(one("urdu", "Variable kya hota hai? Do jumlon mein."));
    report(ur.status === 200 && arabic.test(ur.text), "Urdu reply uses Urdu script");
    const ru = await ask(one("roman-urdu", "Loop kya hota hai? Do jumlon mein."));
    report(
      ru.status === 200 && !arabic.test(ru.text) && /\b(hai|hota|karo|mein|ko|ka|ki|yeh)\b/i.test(ru.text),
      "Roman Urdu reply uses Latin script",
    );
    const memory = await ask({
      profile: profile("english"),
      mode: "coach",
      messages: [
        { role: "user", content: "My loop counter variable is named zebraCount." },
        { role: "mentor", content: "Got it. What would you like to know about it?" },
        { role: "user", content: "What is the exact name of my counter variable? Reply with the name." },
      ],
    });
    report(memory.text.includes("zebraCount"), "Conversation memory across turns");
    const again = await ask(one("english", "In two sentences, what is a variable?"));
    report(again.status === 200 && again.text.length > 20, "Regenerate (repeat request) succeeds");
    const stopped = await ask(one("english", "Explain recursion in detail with three examples."), true);
    report(stopped.status === 200 && stopped.chunks === 1, "Stop after first chunk closes cleanly");
  } catch (error) {
    report(false, "Gemini", error instanceof Error ? error.message : "request failed");
  }
}

async function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim();
  if (!url || !key) return skip("Supabase", "URL or publishable key is empty in .env.local");
  if (/service_role|sb_secret_/.test(key)) return report(false, "Supabase key", "a secret key is in a NEXT_PUBLIC_ variable; replace it");
  const db = createClient(url, key, { auth: { persistSession: false } });
  for (const table of ["profiles", "chat_sessions", "chat_messages", "exercise_attempts", "learning_progress", "mistakes"]) {
    const { data, error } = await db.from(table).select("*").limit(1);
    // Anonymous access must be refused or empty. A missing table means the migration was not applied.
    const missing = error?.code === "PGRST205" || error?.code === "42P01";
    report(!missing && (Boolean(error) || data?.length === 0), `RLS blocks anonymous read of ${table}`, missing ? "table missing: apply the migration" : "");
  }

  const email = process.env.VERIFY_EMAIL?.trim();
  const password = process.env.VERIFY_PASSWORD;
  if (!email || !password) return skip("Account flow", "set VERIFY_EMAIL and VERIFY_PASSWORD for a confirmed test account");
  const user = createClient(url, key, { auth: { persistSession: false } });
  const signIn = await user.auth.signInWithPassword({ email, password });
  report(!signIn.error, "Login with email and password", signIn.error?.message);
  if (signIn.error) return;
  const id = signIn.data.user.id;
  const profileRow = await user.from("profiles").select("id").eq("id", id).maybeSingle();
  report(profileRow.data?.id === id, "Profile created on signup and readable by owner");
  const insert = await user.from("exercise_attempts").insert({ exercise_id: "even", topic: "Conditions", passed: false, passed_cases: 1, total_cases: 4 }).select("id").single();
  report(!insert.error, "Owner can save an attempt", insert.error?.message);
  const all = await user.from("exercise_attempts").select("user_id");
  report(!all.error && (all.data ?? []).every((r) => r.user_id === id), "Owner sees only their own attempts");
  const forged = await user.from("exercise_attempts").insert({ user_id: "00000000-0000-4000-8000-000000000000", exercise_id: "even", topic: "Conditions", passed: true, passed_cases: 4, total_cases: 4 });
  report(Boolean(forged.error), "RLS rejects writing another user's row");
  const reset = await user.auth.resetPasswordForEmail(email, { redirectTo: `${base}/auth/callback?next=/reset-password` });
  report(!reset.error || reset.error.status === 429, "Password recovery email request accepted", reset.error?.message);
  await user.auth.signOut();
}

const health = await fetch(base).then((r) => r.ok).catch(() => false);
report(health, `App reachable at ${base}`);
await gemini();
await supabase();
console.log(failures ? `\n${failures} check(s) failed.` : "\nAll configured checks passed.");
process.exit(failures ? 1 : 0);
