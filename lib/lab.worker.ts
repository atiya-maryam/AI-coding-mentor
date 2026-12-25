import type { RunInput } from "./exercises";
import { runExercise } from "./runner";

self.onmessage = async (event: MessageEvent<RunInput>) => {
  try {
    self.postMessage(await runExercise(event.data));
  } catch {
    self.postMessage({ results: [], error: "The runner stopped. Try a smaller example." });
  }
};
