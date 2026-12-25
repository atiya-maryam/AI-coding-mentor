import { z } from "zod";

export const MAX_CODE = 12000;
export const MAX_QUESTION = 4000;
export const MAX_REPLY = 16000;
export const MAX_BODY = 128 * 1024;
export const MAX_TURNS = 6;

export const profileSchema = z.object({
  language: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[\p{L}\d .+#/_-]+$/u),
  skillLevel: z.enum(["beginner", "intermediate", "advanced"]),
  goal: z.enum(["concept", "debug", "project", "interview"]),
  customGoal: z.string().trim().max(300).optional(),
  explainIn: z.enum(["auto", "english", "roman-urdu", "urdu"]).default("auto"),
});

const question = z.object({
  role: z.literal("user"),
  content: z.string().trim().min(1).max(MAX_QUESTION),
  // Whitespace may change program semantics, especially in a Python snippet.
  codeSnippet: z.string().max(MAX_CODE).optional(),
});
const reply = z.object({
  role: z.literal("mentor"),
  content: z.string().trim().min(1).max(MAX_REPLY),
});
const message = z.discriminatedUnion("role", [question, reply]);
export const modeSchema = z.enum(["coach", "hint", "solution"]);
export const MAX_SUMMARY = 1200;
export const requestSchema = z.object({
  profile: profileSchema,
  mode: modeSchema.default("coach"),
  // Short recap of older questions that no longer fit in the message window.
  summary: z.string().trim().max(MAX_SUMMARY).optional(),
  messages: z
    .array(message)
    .min(1)
    .max(MAX_TURNS * 2 + 1)
    .refine(
      (list) =>
        list.length % 2 === 1 && list.every((msg, i) => msg.role === (i % 2 === 0 ? "user" : "mentor")),
    ),
});
export const sessionSchema = z.object({
  profile: profileSchema,
  messages: z
    .array(message)
    .max(60)
    .refine(
      (list) =>
        list.length % 2 === 0 && list.every((msg, i) => msg.role === (i % 2 === 0 ? "user" : "mentor")),
    ),
});

export type LearnerProfile = z.infer<typeof profileSchema>;
export type ChatMessage = z.infer<typeof message>;
export type ChatRequest = z.infer<typeof requestSchema>;
export type Mode = ChatRequest["mode"];
export type Session = z.infer<typeof sessionSchema>;

// Trim complete turns from the oldest end, keeping the current question intact.
export function makeRequest(session: Session, content: string, code: string, mode: Mode): ChatRequest {
  const messages = session.messages.slice(-MAX_TURNS * 2);
  messages.push({
    role: "user",
    content: content.trim() || "Please review my code and guide me through it.",
    codeSnippet: code.trim() ? code : undefined,
  });
  const request: ChatRequest = { profile: session.profile, mode, messages };
  const encoder = new TextEncoder();
  while (messages.length > 1 && encoder.encode(JSON.stringify(request)).length > MAX_BODY) {
    messages.splice(0, 2);
  }
  const dropped = session.messages.slice(0, session.messages.length - (messages.length - 1));
  const summary = summarizeTurns(dropped);
  if (summary) {
    request.summary = summary;
    if (encoder.encode(JSON.stringify(request)).length > MAX_BODY) delete request.summary;
  }
  return request;
}

// Keeps the most recent earlier questions, newest last, within MAX_SUMMARY characters.
export function summarizeTurns(messages: ChatMessage[]): string | undefined {
  const lines: string[] = [];
  let size = 0;
  const questions = messages.filter((m) => m.role === "user");
  for (let i = questions.length - 1; i >= 0; i--) {
    const q = questions[i];
    const text = q.content.replace(/\s+/g, " ").trim();
    const line = `- ${text.length > 140 ? text.slice(0, 139) + "…" : text}${q.codeSnippet ? " (shared code)" : ""}`;
    if (size + line.length + 1 > MAX_SUMMARY - 40) break;
    lines.unshift(line);
    size += line.length + 1;
  }
  if (!lines.length) return undefined;
  const skipped = questions.length - lines.length;
  return (skipped ? `(${skipped} older questions omitted)\n` : "") + lines.join("\n");
}
