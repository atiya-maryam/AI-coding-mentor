import { test } from "node:test";
import assert from "node:assert/strict";
import { exercises } from "../lib/exercises";
import { runExercise } from "../lib/runner";

for (const { id, starter, solution, cases } of exercises) {
  test(`${id} starter has a reproducible failure and the solution passes every case`, async () => {
    const before = await runExercise({ id, code: starter });
    assert.equal(before.error, undefined);
    assert.ok(before.results.some((result) => !result.pass));
    const after = await runExercise({ id, code: solution });
    assert.equal(after.results.length, cases.length);
    assert.ok(after.results.every((result) => result.pass));
  });
}

test("reports syntax errors and interrupts unbounded loops", async () => {
  assert.ok((await runExercise({ id: "even", code: "function isEven( {" })).error);
  const loop = await runExercise({ id: "even", code: "function isEven(){while(true){}}" });
  assert.match(loop.error ?? "", /Time limit/);
});

test("guest cannot read browser, network or Node globals", async () => {
  const report = await runExercise({
    id: "even",
    code: "function isEven(){return [typeof process, typeof fetch, typeof window, typeof localStorage].join(',')}",
  });
  assert.equal(report.results[0].actual, '"undefined,undefined,undefined,undefined"');
});

test("rejects oversized code and unknown exercises", async () => {
  assert.ok((await runExercise({ id: "even", code: "x".repeat(12001) })).error);
  assert.ok((await runExercise({ id: "other", code: "x" })).error);
});
