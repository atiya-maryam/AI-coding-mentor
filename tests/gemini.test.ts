import assert from "node:assert/strict";
import test from "node:test";

// Run the real route and SDK against a simulated HTTP response. No network or real key.
test("Gemini adapter selects the configured model and preserves the conversation", async (t) => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;
  process.env.GEMINI_API_KEY = "test-only-placeholder";
  process.env.GEMINI_MODEL = "test-mentor-model";
  t.after(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalModel;
  });

  let called = 0;
  t.mock.method(globalThis, "fetch", async (url: RequestInfo | URL, init?: RequestInit) => {
    called++;
    const request = new Request(url, init);
    assert.match(request.url, /models\/test-mentor-model:generateContent/);
    const body = await request.json();
    assert.deepEqual(
      body.contents.map((msg: { role: string }) => msg.role),
      ["user", "model", "user"],
    );
    assert.equal(body.contents[2].parts[1].text, "    return n\n");
    assert.match(body.systemInstruction.parts[0].text, /exactly one new hint/);
    return Response.json({
      candidates: [
        {
          content: { role: "model", parts: [{ text: "Inspect n." }] },
          finishReason: "STOP",
        },
      ],
    });
  });

  const { POST } = await import("../app/api/chat/route");
  const res = await POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: { language: "Python", skillLevel: "beginner", goal: "debug" },
        mode: "hint",
        messages: [
          { role: "user", content: "Can you help?" },
          { role: "mentor", content: "Show me the function." },
          { role: "user", content: "One hint please.", codeSnippet: "    return n\n" },
        ],
      }),
    }),
  );
  assert.equal(called, 1);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { reply: "Inspect n." });
});
