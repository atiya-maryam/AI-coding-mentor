import assert from "node:assert/strict";
import test from "node:test";
import { readEvents, type StreamEvent } from "../lib/ask-mentor";

// Runs the real route and SDK streaming path against a simulated SSE response. No network or key.
test("Gemini streaming adapter forwards chunks as server-sent events", async (t) => {
  const original = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-only-placeholder";
  t.after(() => {
    if (original === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = original;
  });

  let url = "";
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    url = request.url;
    const body = await request.json();
    assert.match(body.systemInstruction.parts[0].text, /Roman Urdu/);
    const chunk = (text: string) =>
      `data: ${JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text }] } }] })}\r\n\r\n`;
    return new Response(chunk("Loop ") + chunk("dekho."), {
      headers: { "Content-Type": "text/event-stream" },
    });
  });

  const { POST } = await import("../app/api/chat/route");
  const res = await POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify({
        profile: { language: "Python", skillLevel: "beginner", goal: "debug", explainIn: "roman-urdu" },
        messages: [{ role: "user", content: "Help" }],
      }),
    }),
  );
  assert.equal(res.status, 200);
  assert.match(url, /:streamGenerateContent/);
  const events: StreamEvent[] = [];
  for await (const event of readEvents(res.body!)) events.push(event);
  assert.deepEqual(events, [{ delta: "Loop " }, { delta: "dekho." }, { done: true }]);
});
