"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import { Decoration, EditorView } from "@codemirror/view";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CircleX,
  FileCode2,
  Lightbulb,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { exercises, type Exercise, type RunReport } from "@/lib/exercises";
import { setMood } from "@/lib/mascot";
import FailureHint from "./FailureHint";

const Mascot = dynamic(() => import("./Mascot"), { ssr: false, loading: () => <div style={{ width: 64 }} /> });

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
          <div>
            <p className="eyebrow">JavaScript</p>
            <h1>Practice lab</h1>
          </div>
        </div>
        <p className="lab-meta">
          <span className="live" aria-hidden="true" /> Runs in your browser · No API key needed
        </p>
      </div>
      <div className="lab-choices">
        {exercises.map((ex, i) => (
          <button key={ex.id} onClick={() => setIndex(i)} aria-pressed={index === i}>
            {completed.includes(ex.id) ? <CheckCircle2 size={17} aria-label="Solved" /> : <span>0{i + 1}</span>}{" "}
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
type LogLine = { id: number; time: string; text: string; kind: "info" | "ok" | "bad" };

const SPLIT_KEY = "mentor.split.v1";
const burst = Array.from({ length: 14 }, (_, i) => ({
  a: `${(360 / 14) * i}deg`,
  d: `${38 + (i % 3) * 12}px`,
  c: ["#ef6a1f", "#f5a524", "#22a06b", "#26272b"][i % 4],
}));

function errorLine(message: string | undefined, lines: number) {
  const n = Number(/^Line (\d+)/.exec(message ?? "")?.[1]);
  return n >= 1 && n <= lines ? n : null;
}

function Challenge({ exercise, code, onChange, onPass, onReport, onNext, initialUrdu }: ChallengeProps) {
  const [urdu, setUrdu] = useState(initialUrdu);
  const [hints, setHints] = useState(0);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<RunReport | null>(null);
  const [tab, setTab] = useState<"tests" | "console">("tests");
  const [log, setLog] = useState<LogLine[]>([]);
  const [runs, setRuns] = useState(0);
  const [split, setSplit] = useState(38);
  const [dragging, setDragging] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => () => stop.current?.(), []);
  useEffect(() => {
    const saved = Number(localStorage.getItem(SPLIT_KEY));
    // Restore the learner's pane width after hydration.
    const id = setTimeout(() => saved >= 25 && saved <= 60 && setSplit(saved), 0);
    return () => clearTimeout(id);
  }, []);

  const passed = report?.results.filter((result) => result.pass).length ?? 0;
  const solved = passed === exercise.cases.length && !report?.error;
  const badLine = errorLine(report?.error, code.split("\n").length);

  const extensions = useMemo(() => {
    if (!badLine) return [javascript()];
    const mark = Decoration.line({ class: "cm-error-line" });
    return [
      javascript(),
      EditorView.decorations.of((view) => Decoration.set([mark.range(view.state.doc.line(badLine).from)])),
    ];
  }, [badLine]);

  function write(text: string, kind: LogLine["kind"] = "info") {
    const time = new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setLog((prev) => [...prev.slice(-80), { id: Date.now() + Math.random(), time, text, kind }]);
  }

  function run() {
    if (stop.current) return;
    setReport(null);
    const n = runs + 1;
    setRuns(n);
    write(`Run #${n} · ${exercise.cases.length} cases`);
    try {
      const worker = new Worker(new URL("../lib/lab.worker.ts", import.meta.url), { type: "module" });
      const timeout = window.setTimeout(
        () => finish({ results: [], error: "Time limit reached. Check your loop or try again." }),
        // Backstop only: the sandbox interrupts loops after 200 ms per case. A cold start downloads the engine.
        12000,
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
        setTab("tests");
        onReport(result);
        result.results.forEach((row, i) => {
          const [input, expected] = exercise.cases[i];
          write(
            `${row.pass ? "✓" : "✗"} ${exercise.name}(${JSON.stringify(input)}) → ${row.actual}${row.pass ? "" : `, expected ${JSON.stringify(expected)}`}`,
            row.pass ? "ok" : "bad",
          );
        });
        if (result.error) write(`Error: ${result.error}`, "bad");
        const ok =
          !result.error &&
          result.results.length === exercise.cases.length &&
          result.results.every((row) => row.pass);
        if (ok) {
          write("All tests passed.", "ok");
          setMood("celebrate", 3000);
          onPass();
        } else setMood("curious", 3200);
      }
      worker.onmessage = (event: MessageEvent<RunReport>) => finish(event.data);
      worker.onerror = () => finish({ results: [], error: "Could not load the runner. Refresh the page and retry." });
      setRunning(true);
      setMood("thinking");
      worker.postMessage({ id: exercise.id, code });
    } catch {
      stop.current?.();
      setRunning(false);
      setMood("idle", 0);
      setReport({ results: [], error: "This browser could not start the code runner." });
    }
  }

  function update(text: string) {
    setReport(null);
    onChange(text);
    setMood("typing", 900);
  }

  function resize(clientX: number) {
    const box = grid.current?.getBoundingClientRect();
    if (!box) return;
    const value = Math.min(60, Math.max(25, ((clientX - box.left) / box.width) * 100));
    setSplit(value);
  }
  function persist(value: number) {
    try {
      localStorage.setItem(SPLIT_KEY, String(Math.round(value)));
    } catch {
      // Optional preference.
    }
  }

  return (
    <div className="ide" ref={grid} style={{ "--split": `${split}%` } as React.CSSProperties}>
      <aside className="panel task">
        <span className="topic-tag">{exercise.topic}</span>
        <h2>{exercise.title}</h2>
        <p>{exercise.task}</p>
        <div className="sample">
          <span className="eyebrow">Example</span>
          <code>
            {exercise.name}({JSON.stringify(exercise.cases[0][0])}) → {JSON.stringify(exercise.cases[0][1])}
          </code>
        </div>
        <div className="row between">
          <button className="link row" disabled={hints >= exercise.hints.length} onClick={() => setHints(hints + 1)}>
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

      <div
        className="splitter"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize panels"
        aria-valuemin={25}
        aria-valuemax={60}
        aria-valuenow={Math.round(split)}
        tabIndex={0}
        data-dragging={dragging}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
        }}
        onPointerMove={(e) => dragging && resize(e.clientX)}
        onPointerUp={() => {
          setDragging(false);
          persist(split);
        }}
        onKeyDown={(e) => {
          const step = e.key === "ArrowLeft" ? -2 : e.key === "ArrowRight" ? 2 : 0;
          if (!step) return;
          e.preventDefault();
          const next = Math.min(60, Math.max(25, split + step));
          setSplit(next);
          persist(next);
        }}
      />

      <section className="panel console" aria-label="JavaScript editor">
        <div
          className="editor"
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              if (!running && code.trim()) run();
            }
          }}
        >
          <div className="filebar">
            <span className="tab">
              <FileCode2 size={14} />
              {exercise.id}.js
            </span>
            <button
              disabled={running}
              onClick={() => {
                if (code === exercise.starter || confirm("Restore the starter code for this exercise?"))
                  update(exercise.starter);
              }}
            >
              <RotateCcw size={13} /> Reset
            </button>
          </div>
          <CodeMirror
            value={code}
            onChange={update}
            readOnly={running}
            extensions={extensions}
            theme={oneDark}
            height="236px"
            aria-label="Your JavaScript"
            basicSetup={{ foldGutter: false, autocompletion: false, highlightActiveLineGutter: false }}
          />
          <div className="editor-pip" aria-hidden="true">
            <Mascot size={128} />
          </div>
        </div>
        <div className="runbar">
          <h3 aria-live="polite">
            {report ? (
              <>
                <span className={solved ? "score-pass" : ""}>{passed}</span> / {exercise.cases.length} passed
              </>
            ) : (
              "Test cases"
            )}
          </h3>
          <div className="row">
            <span className="muted small-text" aria-hidden="true">
              <kbd>Ctrl</kbd>+<kbd>Enter</kbd>
            </span>
            <button className="primary" onClick={run} disabled={running || !code.trim()}>
              {running ? <span className="run-spinner" aria-hidden="true" /> : <Play size={15} fill="currentColor" />}
              {running ? "Running…" : "Run tests"}
            </button>
          </div>
        </div>
        {report?.error && (
          <p role="alert" className="notice error">
            {report.error}
          </p>
        )}
        <div className="out-tabs" role="tablist" aria-label="Output">
          <button role="tab" aria-selected={tab === "tests"} onClick={() => setTab("tests")}>
            Tests
          </button>
          <button role="tab" aria-selected={tab === "console"} onClick={() => setTab("console")}>
            Console{log.length > 0 && <span className="count">{log.length}</span>}
          </button>
        </div>
        {tab === "tests" ? (
          <div className="table-scroll" role="tabpanel" aria-label="Tests">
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
                    <tr key={`${i}-${runs}`} className={row ? "ran" : ""}>
                      <td>{JSON.stringify(input)}</td>
                      <td>{JSON.stringify(expected)}</td>
                      <td className={!row ? "" : row.pass ? "pass" : "fail"}>
                        <span className="row">
                          {row &&
                            (row.pass ? (
                              <Check size={15} aria-label="Passed" />
                            ) : (
                              <CircleX size={15} aria-label="Failed" />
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
        ) : (
          <div role="tabpanel" aria-label="Console">
            <div className="log-actions">
              <button className="ghost" onClick={() => setLog([])} disabled={!log.length}>
                <Trash2 size={13} /> Clear
              </button>
            </div>
            {log.length ? (
              <ol className="log" aria-live="polite">
                {log.map((line) => (
                  <li key={line.id}>
                    <time>{line.time}</time>
                    <span className={line.kind === "info" ? "" : line.kind}>{line.text}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted small-text" style={{ padding: "8px 16px 16px" }}>
                Run your code to see each case here.
              </p>
            )}
          </div>
        )}
        {report && !solved && code.length <= 12000 && (
          <FailureHint key={String(urdu)} exercise={exercise} report={report} code={code} urdu={urdu} />
        )}
        {solved && (
          <div className="success success-bar" role="status">
            <span className="burst" aria-hidden="true">
              {burst.map((b, i) => (
                <i key={i} style={{ "--a": b.a, "--d": b.d, "--c": b.c } as React.CSSProperties} />
              ))}
            </span>
            <span className="row">
              <CheckCircle2 size={18} /> All tests passed!
            </span>
            {onNext && (
              <button onClick={onNext} className="primary">
                Next exercise <ArrowRight size={15} />
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
