"use client";

import { useRef, useState, useEffect } from "react";
import FailureHint from "./FailureHint";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CircleX,
  FileCode2,
  Lightbulb,
  Play,
  RotateCcw,
} from "lucide-react";
import { exercises, type Exercise, type RunReport } from "@/lib/exercises";

const extensions = [javascript()];
type Props = {
  completed: string[];
  onSolved: (id: string) => void;
  preferUrdu: boolean;
  onAttempt?: (exercise: Exercise, report: RunReport) => void;
  initialId?: string;
};

export default function PracticeLab({ completed, onSolved, preferUrdu, onAttempt, initialId }: Props) {
  const [index, setIndex] = useState(() => Math.max(0, exercises.findIndex((e) => e.id === initialId)));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const exercise = exercises[index];
  return (
    <div className="lab">
      <div className="lab-title">
        <div>
          <p className="eyebrow">JavaScript</p>
          <h1>Practice lab</h1>
        </div>
        <p className="muted">Runs in your browser · No API key needed</p>
      </div>
      <div className="lab-choices">
        {exercises.map((ex, i) => (
          <button key={ex.id} onClick={() => setIndex(i)} aria-pressed={index === i}>
            {completed.includes(ex.id) ? (
              <CheckCircle2 size={18} aria-label="Solved" />
            ) : (
              <span>0{i + 1}</span>
            )}{" "}
            {ex.topic}
          </button>
        ))}
      </div>
      <Challenge
        key={exercise.id}
        exercise={exercise}
        code={drafts[exercise.id] ?? exercise.starter}
        onChange={(text) => setDrafts((prev) => ({ ...prev, [exercise.id]: text }))}
        onPass={() => onSolved(exercise.id)}
        onReport={(report) => onAttempt?.(exercise, report)}
        initialUrdu={preferUrdu}
        onNext={index < exercises.length - 1 ? () => setIndex(index + 1) : undefined}
      />
    </div>
  );
}

type ChallengeProps = {
  exercise: Exercise;
  code: string;
  initialUrdu: boolean;
  onChange: (code: string) => void;
  onPass: () => void;
  onReport: (report: RunReport) => void;
  onNext?: () => void;
};

function Challenge({ exercise, code, onChange, onPass, onReport, onNext, initialUrdu }: ChallengeProps) {
  const [urdu, setUrdu] = useState(initialUrdu);
  const [hints, setHints] = useState(0);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<RunReport | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const passed = report?.results.filter((result) => result.pass).length ?? 0;
  const solved = passed === exercise.cases.length && !report?.error;
  function run() {
    if (stop.current) return;
    setReport(null);
    try {
      const worker = new Worker(new URL("../lib/lab.worker.ts", import.meta.url), { type: "module" });
      const timeout = window.setTimeout(
        () => finish({ results: [], error: "Time limit reached. Check your loop or try again." }),
        5000,
      );
      stop.current = () => {
        clearTimeout(timeout);
        worker.terminate();
        stop.current = null;
      };
      function finish(result: RunReport) {
        if (!stop.current) return;
        stop.current();
        setReport(result);
        setRunning(false);
        onReport(result);
        if (
          !result.error &&
          result.results.length === exercise.cases.length &&
          result.results.every((row) => row.pass)
        )
          onPass();
      }
      worker.onmessage = (event: MessageEvent<RunReport>) => finish(event.data);
      worker.onerror = () =>
        finish({ results: [], error: "Could not load the runner. Refresh the page and retry." });
      setRunning(true);
      worker.postMessage({ id: exercise.id, code });
    } catch {
      stop.current?.();
      setRunning(false);
      setReport({ results: [], error: "This browser could not start the code runner." });
    }
  }
  function update(text: string) {
    setReport(null);
    onChange(text);
  }
  return (
    <div className="lab-grid">
      <aside className="panel task">
        <h2>{exercise.title}</h2>
        <p>{exercise.task}</p>
        <div className="sample">
          <span className="eyebrow">Example</span>
          <code>
            {exercise.name}({JSON.stringify(exercise.cases[0][0])}) →{" "}
            {JSON.stringify(exercise.cases[0][1])}
          </code>
        </div>
        <div className="row between">
          <button
            className="link row"
            disabled={hints >= exercise.hints.length}
            onClick={() => setHints(hints + 1)}
          >
            <Lightbulb size={16} />
            {hints ? "Next hint" : "Get a hint"} ({hints}/{exercise.hints.length})
          </button>
          <button className="quiet" onClick={() => setUrdu(!urdu)}>
            {urdu ? "English" : "Roman Urdu"}
          </button>
        </div>
        {exercise.hints.slice(0, hints).map(([en, roman]) => (
          <p className="hint" key={en}>
            {urdu ? roman : en}
          </p>
        ))}
        <details>
          <summary>Show solution</summary>
          <pre>{exercise.solution}</pre>
          <p>{exercise.why}</p>
        </details>
      </aside>
      <section className="panel console" aria-label="JavaScript editor">
        <div className="editor">
          <div className="filebar row between">
            <span className="row">
              <FileCode2 size={16} />
              {exercise.id}.js
            </span>
            <button
              className="row"
              disabled={running}
              onClick={() => {
                if (code === exercise.starter || confirm("Restore the starter code for this exercise?"))
                  update(exercise.starter);
              }}
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
          <CodeMirror
            value={code}
            onChange={update}
            readOnly={running}
            extensions={extensions}
            theme={oneDark}
            height="224px"
            aria-label="Your JavaScript"
            basicSetup={{ foldGutter: false, autocompletion: false, highlightActiveLineGutter: false }}
          />
        </div>
        <div className="row between runbar">
          <h3 aria-live="polite">
            {report ? `${passed} / ${exercise.cases.length} passed` : "Test cases"}
          </h3>
          <button className="primary" onClick={run} disabled={running || !code.trim()}>
            <Play size={16} fill="currentColor" />
            {running ? "Running…" : "Run tests"}
          </button>
        </div>
        {report?.error && (
          <p role="alert" className="notice">
            {report.error}
          </p>
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Input</th>
                <th>Expected</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {exercise.cases.map(([input, expected], i) => {
                const row = report?.results[i];
                return (
                  <tr key={i}>
                    <td>{JSON.stringify(input)}</td>
                    <td>{JSON.stringify(expected)}</td>
                    <td className={!row ? "" : row.pass ? "pass" : "fail"}>
                      <span className="row">
                        {row &&
                          (row.pass ? (
                            <Check size={16} aria-label="Passed" />
                          ) : (
                            <CircleX size={16} aria-label="Failed" />
                          ))}
                        {row ? row.actual : "—"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {report && !solved && code.length <= 12000 && (
          <FailureHint key={String(urdu)} exercise={exercise} report={report} code={code} urdu={urdu} />
        )}
        {solved && (
          <div className="success row between" role="status">
            <span className="row">
              <CheckCircle2 size={18} /> All tests passed!
            </span>
            {onNext && (
              <button onClick={onNext} className="row">
                Next exercise <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
