import variant from "@jitl/quickjs-singlefile-browser-release-sync";
import { newQuickJSWASMModuleFromVariant, shouldInterruptAfterDeadline } from "quickjs-emscripten-core";
import { exercises, type RunInput, type RunReport } from "./exercises";

// Imported only by the dedicated worker and unit tests. No host bindings or module loader.
export async function runExercise({ id, code }: RunInput): Promise<RunReport> {
  const exercise = exercises.find((item) => item.id === id);
  if (!exercise || !code.trim() || code.length > 12000) {
    return { results: [], error: "Use between 1 and 12,000 characters of JavaScript." };
  }
  const vm = await newQuickJSWASMModuleFromVariant(variant);
  const results = [];
  for (const [input, expected] of exercise.cases) {
    try {
      // A new VM context per case. Compare the result with the answer outside the guest.
      const actual = vm.evalCode(`"use strict";\n${code}\n;${exercise.name}(${JSON.stringify(input)})`, {
        shouldInterrupt: shouldInterruptAfterDeadline(Date.now() + 200),
        memoryLimitBytes: 4 * 1024 * 1024,
        maxStackSizeBytes: 256 * 1024,
      });
      const printable = ["number", "boolean", "string"].includes(typeof actual)
        ? JSON.stringify(actual).slice(0, 140)
        : actual === null
          ? "null"
          : typeof actual;
      results.push({ actual: printable, pass: actual === expected });
    } catch (err) {
      const detail = typeof err === "object" && err !== null ? err : null;
      const message =
        detail && "message" in detail && typeof detail.message === "string"
          ? detail.message
          : typeof err === "string"
            ? err
            : "Unable to evaluate this function.";
      const line =
        detail && "stack" in detail && typeof detail.stack === "string"
          ? /eval\.js:(\d+)/.exec(detail.stack)
          : null;
      const reason =
        line && Number(line[1]) > 1 && Number(line[1]) <= code.split("\n").length + 1
          ? `Line ${Number(line[1]) - 1} · ${message}`
          : message;
      const error = /interrupted/i.test(reason)
        ? "Time limit reached. Check whether your loop can finish."
        : reason.slice(0, 180);
      return { results, error };
    }
  }
  return { results };
}
