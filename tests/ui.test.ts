import test from "node:test";
import assert from "node:assert/strict";
import { emailError, passwordError, passwordScore } from "../lib/validate";
import { highlight, languageId } from "../lib/highlight";

test("email validation gives specific messages", () => {
  assert.equal(emailError(""), "Enter your email.");
  for (const bad of ["a", "a@b", "a b@c.io", "@x.io"]) assert.match(emailError(bad), /valid email/, bad);
  assert.equal(emailError("  sara@example.com "), "");
});

test("password rules differ for new and existing passwords, and strength is monotonic", () => {
  assert.equal(passwordError("", false), "Enter your password.");
  assert.equal(passwordError("short", false), "");
  assert.equal(passwordError("short", true), "Use at least 8 characters.");
  assert.equal(passwordError("x".repeat(73), false), "Use 72 characters or fewer.");
  assert.deepEqual(
    ["", "abc", "abcdefgh", "abcdEFGH", "abcdEFG1", "abcdEF1!"].map(passwordScore),
    [0, 1, 1, 2, 3, 4],
  );
});

test("code highlighting maps learner languages and escapes HTML", () => {
  assert.equal(languageId("C++"), "cpp");
  assert.equal(languageId("HTML/CSS"), "xml");
  assert.equal(languageId("Brainfork"), undefined);
  const html = highlight('const s = "<script>";', "JavaScript") ?? "";
  assert.match(html, /hljs-keyword/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.equal(highlight("x", "unknown"), null);
});
