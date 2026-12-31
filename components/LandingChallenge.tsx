"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowRight, Check, Lightbulb, Play, RotateCcw, X } from "lucide-react";
import { exercises, type RunReport } from "@/lib/exercises";
import { setMood } from "@/lib/mascot";
import { highlight } from "@/lib/highlight";

const Mascot = dynamic(() => import("./Mascot"), { ssr: false, loading: () => <div style={{ width: 132, height: 132 }} /> });
const ex = exercises[0];

// A real, runnable challenge on the landing page. Uses the same sandboxed worker as the lab.
export default function LandingChallenge({ openLab }: { openLab: () => void }) {
  const [code, setCode] = useState(ex.starter);
  const [report, setReport] = useState<RunReport | null>(null);
  const [running, setRunning] = useState(false);
  const [hint, setHint] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const shadow = useRef<HTMLPreElement>(null);
  useEffect(() => () => stop.current?.(), []);

  const passed = report?.results.filter((r) => r.pass).length ?? 0;
  const solved = Boolean(report && !report.error && passed === ex.cases.length);

  function run() {
    if (stop.current || !code.trim()) return;
    setReport(null);
    let worker: Worker;
    try {
      worker = new Worker(new URL("../lib/lab.worker.ts", import.meta.url), { type: "module" });
    } catch {
      setReport({ results: [], error: "This browser could not start the code runner." });
      return;
    }
    const timer = setTimeout(() => finish({ results: [], error: "Time limit reached. Check your loop." }), 12000); // backstop; the sandbox stops loops after 200 ms per case
    stop.current = () => {
      clearTimeout(timer);
      worker.terminate();
      stop.current = null;
    };
    function finish(result: RunReport) {
      if (!stop.current) return;
      stop.current();
      setRunning(false);
      setReport(result);
      const ok = !result.error && result.results.length === ex.cases.length && result.results.every((r) => r.pass);
      setMood(ok ? "celebrate" : "curious", 3000);
    }
    worker.onmessage = (e: MessageEvent<RunReport>) => finish(e.data);
    worker.onerror = () => finish({ results: [], error: "Could not load the runner. Refresh and retry." });
    setRunning(true);
    setMood("thinking");
    worker.postMessage({ id: ex.id, code });
  }

  function edit(value: string) {
    setCode(value);
    setReport(null);
    setMood("typing", 900);
  }

  const lines = code.split("\n").length;
  const status = running
    ? "Pip is running your code…"
    : report?.error
      ? report.error
      : report
        ? solved
          ? `All ${ex.cases.length} cases pass. Nice fix!`
          : `${passed} of ${ex.cases.length} cases pass. Look again at the remainder.`
        : "There’s a bug on line 2. Fix it, then run your code.";

  return (
    <section id="challenge" className="lc" aria-label="Try a coding challenge">
      <div className="lc-top">
        <span className="dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="lc-file">even.js</span>
        <span className="lc-tag">Live challenge</span>
      </div>
      <p className="lc-task">
        <b>{ex.title}.</b> {ex.task}
      </p>
      <div className="lc-editor">
        <pre className="lc-gutter" aria-hidden="true">
          {Array.from({ length: lines }, (_, i) => i + 1).join("\n")}
        </pre>
        <div className="lc-code">
        {/* Highlighted copy under a transparent textarea; highlight.js escapes the source. */}
        <pre ref={shadow} className="lc-shadow hljs" aria-hidden="true">
          <code dangerouslySetInnerHTML={{ __html: (highlight(code, "javascript") ?? "") + "\n" }} />
        </pre>
        <textarea
          onScroll={(e) => {
            if (shadow.current) shadow.current.scrollLeft = e.currentTarget.scrollLeft;
          }}
          aria-label="Challenge code"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          value={code}
          rows={Math.max(4, lines)}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              run();
            } else if (e.key === "Tab" && !e.shiftKey) {
              e.preventDefault();
              const el = e.currentTarget;
              const at = el.selectionStart;
              edit(code.slice(0, at) + "  " + code.slice(el.selectionEnd));
              requestAnimationFrame(() => (el.selectionStart = el.selectionEnd = at + 2));
            }
          }}
        />
        </div>
        <div className="lc-pip" aria-hidden="true">
          <Mascot size={132} greet />
        </div>
      </div>
      <ul className="lc-cases" aria-label="Test cases">
        {ex.cases.map(([input, expected], i) => {
          const row = report?.results[i];
          return (
            <li key={`${i}-${report ? "r" : "n"}`} data-state={!row ? "idle" : row.pass ? "pass" : "fail"}>
              {row && (row.pass ? <Check size={13} aria-label="case passes" /> : <X size={13} aria-label="case fails" />)}
              <code>
                {ex.name}({JSON.stringify(input)})
              </code>
              <span>→ {row ? row.actual : JSON.stringify(expected)}</span>
            </li>
          );
        })}
      </ul>
      <p className={`lc-status ${solved ? "ok" : report ? "bad" : ""}`} aria-live="polite">
        {status}
      </p>
      {hint && <p className="hint">{ex.hints[0][0]}</p>}
      <div className="lc-actions">
        <button className="primary" onClick={run} disabled={running || !code.trim()}>
          <Play size={15} fill="currentColor" /> {running ? "Running…" : "Run code"}
        </button>
        <button className="ghost" onClick={() => setHint(!hint)} aria-expanded={hint}>
          <Lightbulb size={15} /> Hint
        </button>
        <button className="ghost" onClick={() => edit(ex.starter)} disabled={code === ex.starter}>
          <RotateCcw size={14} /> Reset
        </button>
        <button className="quiet lc-more" onClick={openLab}>
          More challenges <ArrowRight size={15} />
        </button>
      </div>
      <p className="lc-keys muted">
        <kbd>Ctrl</kbd>+<kbd>Enter</kbd> runs · runs safely in your browser
      </p>
    </section>
  );
}
