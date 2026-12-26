import test from "node:test";
import assert from "node:assert/strict";
import { geminiKey } from "../lib/ai-config";

test("status reports AI availability as a boolean and never leaks the key", async (t) => {
  const original = process.env.GEMINI_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = original;
  });
  const { GET } = await import("../app/api/status/route");
  for (const [value, ai] of [
    ["", false],
    ["your_gemini_api_key_here", false],
    ["  ", false],
    ["test-only-secret-value", true],
  ] as const) {
    process.env.GEMINI_API_KEY = value;
    assert.equal(geminiKey() !== null, ai);
    const res = GET();
    const text = await res.text();
    assert.deepEqual(JSON.parse(text), { ai });
    assert.doesNotMatch(text, /secret/);
    assert.equal(res.headers.get("cache-control"), "no-store");
  }
});
