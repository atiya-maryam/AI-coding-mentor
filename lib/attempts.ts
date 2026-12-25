import type { Exercise, RunReport } from "./exercises";
import type { Attempt, Mistake } from "./learning";

const clip = (text: string) => (text.length > 500 ? text.slice(0, 499) + "…" : text);

// Turns a lab run into an attempt record and, when it failed, the first mistake.
export function attemptFromReport(exercise: Exercise, report: RunReport, at: Date) {
  const total = exercise.cases.length;
  const passedCases = report.error ? 0 : report.results.filter((r) => r.pass).length;
  const passed = !report.error && report.results.length === total && passedCases === total;
  const attempt: Attempt = {
    exerciseId: exercise.id,
    topic: exercise.topic,
    passed,
    passedCases,
    totalCases: total,
    at: at.toISOString(),
  };
  let mistake: Mistake | null = null;
  if (!passed) {
    const index = report.results.findIndex((r) => !r.pass);
    mistake =
      report.error || index === -1
        ? { exerciseId: exercise.id, topic: exercise.topic, error: clip(report.error || "Incomplete run"), at: attempt.at }
        : {
            exerciseId: exercise.id,
            topic: exercise.topic,
            input: clip(JSON.stringify(exercise.cases[index][0])),
            expected: clip(JSON.stringify(exercise.cases[index][1])),
            actual: clip(report.results[index].actual),
            at: attempt.at,
          };
  }
  return { attempt, mistake };
}
