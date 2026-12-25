"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { askMentor } from "@/lib/ask-mentor";
import { makeRequest } from "@/lib/types";
import type { Exercise, RunReport } from "@/lib/exercises";
import ChatMessage from "./ChatMessage";
import { setMood } from "@/lib/mascot";

type Props = { exercise: Exercise; report: RunReport; code: string; urdu: boolean };

export default function FailureHint({ exercise, report, code, urdu }: Props) {
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const index = report.results.findIndex((row) => !row.pass);
  const reason =
    index === -1
      ? report.error
      : `For ${exercise.name}(${JSON.stringify(exercise.cases[index][0])}), I expected ${JSON.stringify(exercise.cases[index][1])} and got ${report.results[index].actual}.`;

  async function ask() {
    if (request.current || !reason) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    const payload = makeRequest(
      {
        profile: {
          language: "JavaScript",
          skillLevel: "beginner",
          goal: "debug",
          explainIn: urdu ? "roman-urdu" : "english",
        },
        messages: [],
      },
      `${exercise.task}\nMy browser test reported: ${reason}\nHelp me trace this failure with one hint.`,
      code,
      "hint",
    );
    setMood("thinking");
    try {
      const text = await askMentor(payload, controller.signal);
      if (!controller.signal.aborted) setReply(text);
      setMood("idle", 0);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Try again later.");
      setMood(controller.signal.aborted ? "idle" : "curious", controller.signal.aborted ? 0 : 2600);
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  return (
    <div className="failure-hint">
      {reply ? (
        <ChatMessage message={{ role: "mentor", content: reply }} />
      ) : (
        <>
          <div className="row between">
            <strong>Stuck on a failed test?</strong>
            <button className="quiet" onClick={ask} disabled={busy}>
              <Sparkles size={15} />
              {busy ? "Thinking…" : "Ask for an AI hint"}
            </button>
          </div>
          <p className="fine">
            This sends your code and one failure to Gemini. The hints beside the task work offline.
          </p>
          {error && (
            <p role="alert" className="notice">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  );
}
