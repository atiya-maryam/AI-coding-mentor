import test from "node:test";
import assert from "node:assert/strict";
import { createBudget, createChatHandler } from "../lib/chat-handler";
import { buildContents, buildSystemPrompt } from "../lib/mentor-prompt";
import { MAX_BODY, makeRequest, requestSchema, type Session } from "../lib/types";

const profile = {
  language: "Python",
  goal: "debug",
  skillLevel: "beginner",
  explainIn: "roman-urdu",
} as const;
const session: Session = { profile, messages: [] };
const code = "    if n:\n        return n\n    return 0\n";
const input = makeRequest(session, "Help", code, "hint");
const post = (body: unknown, type = "application/json") =>
  new Request("http://localhost/api/chat", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "Content-Type": type },
  });

test("Python indentation and trailing newline arrive once, intact, with the proper mode", async () => {
  const handler = createChatHandler(async (request) => {
    assert.equal(request.mode, "hint");
    const parts = buildContents(request).flatMap((c) => c.parts);
    assert.equal(parts.filter((part) => part.text === code).length, 1);
    assert.match(buildSystemPrompt(request.profile, request.mode), /Roman Urdu/);
    return "Inspect the indentation.";
  });
  const response = await handler(post(input));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { reply: "Inspect the indentation." });
});

test("only the solution action explicitly instructs the mentor to reveal a fix", () => {
  const prompt = (mode: "hint" | "solution") =>
    buildSystemPrompt({ ...profile, customGoal: "private phrase" }, mode);
  assert.match(prompt("hint"), /Do not give the solution/);
  assert.doesNotMatch(prompt("hint"), /private phrase|Show a minimal corrected example/);
  assert.match(prompt("solution"), /Show a minimal corrected example/);
});

test("reject invalid profile, unauthorized roles, invalid message order and oversized code before inference", async () => {
  let calls = 0;
  const handler = createChatHandler(async () => {
    calls++;
    return "Should never be sent";
  });
  for (const body of [
    "{",
    null,
    {},
    { ...input, messages: [] },
    { ...input, mode: "bad" },
    { ...input, profile: { ...profile, skillLevel: "expert" } },
    { ...input, messages: [{ role: "system", content: "Hello" }] },
    { ...input, messages: [{ role: "mentor", content: "hello" }] },
    { ...input, messages: [{ role: "user", content: " " }] },
    { ...input, messages: [{ role: "user", content: "ok", codeSnippet: "a".repeat(12001) }] },
  ])
    assert.equal((await handler(post(body))).status, 400);
  assert.equal((await handler(post(input, "text/plain"))).status, 415);
  assert.equal((await handler(post("x".repeat(MAX_BODY + 1)))).status, 413);
  assert.equal(calls, 0);
});

test("send at most six pairs and also fit the UTF-8 byte budget", () => {
  for (const snippet of ["hello", "測".repeat(12000)]) {
    const history: Session = { profile, messages: [] };
    for (let i = 0; i < 14; i++) {
      history.messages.push(
        { role: "user", content: String(i), codeSnippet: snippet },
        { role: "mentor", content: "Ok" },
      );
    }
    const result = makeRequest(history, "", snippet, "coach");
    assert.ok(Buffer.byteLength(JSON.stringify(result)) <= MAX_BODY);
    assert.equal(result.messages.at(-1)?.role, "user");
    assert.equal(result.messages.length, snippet === "hello" ? 13 : 5);
    assert.equal(requestSchema.safeParse(result).success, true);
    assert.equal(history.messages.length, 28);
  }
});

test("quota returns an accurate retry delay and resets", async () => {
  let time = 0;
  const handler = createChatHandler(
    async () => "yes",
    createBudget(1, () => time),
  );
  assert.equal((await handler(post(input))).status, 200);
  time = 1001;
  const denied = await handler(post(input));
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get("retry-after"), "59");
  time = 60000;
  assert.equal((await handler(post(input))).status, 200);
});

test("missing credentials, provider quota, empty replies and upstream errors have safe responses", async () => {
  assert.equal((await createChatHandler(null)(post(input))).status, 503);
  assert.equal((await createChatHandler(async () => " ")(post(input))).status, 502);
  for (const status of [429, 500]) {
    const handler = createChatHandler(async () => {
      throw Object.assign(new Error("private-token"), { status });
    });
    const response = await handler(post(input));
    assert.equal(response.status, status === 429 ? 429 : 502);
    assert.doesNotMatch(await response.text(), /private-token/);
  }
});

test("timeout cancels the provider request", async () => {
  const handler = createChatHandler(
    (_, signal) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => resolve("late"), 500);
        signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(signal.reason);
        });
      }),
    createBudget(),
    10,
  );
  assert.equal((await handler(post(input))).status, 504);
});
