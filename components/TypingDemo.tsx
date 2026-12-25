"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, CircleCheck, CircleX, RotateCcw } from "lucide-react";

// The bug from the first lab exercise, fixed live. Plays once when visible.
const BEFORE = "  return n % 2 === 1;";
const AFTER = "  return n % 2 === 0;";
const FIX_AT = BEFORE.length - 2; // position of the "1"

function tokens(line: string) {
  return line
    .split(/(\bfunction\b|\breturn\b|\bisEven\b|\b\d+\b|\/\/.*)/)
    .map((part, i) =>
      /^(function|return)$/.test(part) ? (
        <span key={i} className="tok-k">
          {part}
        </span>
      ) : part === "isEven" ? (
        <span key={i} className="tok-f">
          {part}
        </span>
      ) : /^\d+$/.test(part) ? (
        <span key={i} className="tok-n">
          {part}
        </span>
      ) : part.startsWith("//") ? (
        <span key={i} className="tok-c">
          {part}
        </span>
      ) : (
        part
      ),
    );
}

export default function TypingDemo({ onOpen }: { onOpen: () => void }) {
  // Steps: type the buggy line, pause, delete the 1, type 0.
  const [line, setLine] = useState(BEFORE);
  const [fixed, setFixed] = useState(false);
  const [run, setRun] = useState(0);
  const [typing, setTyping] = useState(false);
  const box = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Show the end state without animating.
      const id = setTimeout(() => {
        setLine(AFTER);
        setFixed(true);
      }, 0);
      return () => clearTimeout(id);
    }
    let timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const start = () => {
      setTyping(true);
      setFixed(false);
      setLine("");
      let t = 200;
      for (let i = 1; i <= BEFORE.length; i++) at((t += 38), () => setLine(BEFORE.slice(0, i)));
      t += 1100;
      for (let i = BEFORE.length - 1; i >= FIX_AT; i--) at((t += 90), () => setLine(BEFORE.slice(0, i)));
      t += 300;
      for (let i = FIX_AT + 1; i <= AFTER.length; i++) at((t += 110), () => setLine(AFTER.slice(0, i)));
      at(t + 500, () => {
        setFixed(true);
        setTyping(false);
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        start();
      }
    });
    if (box.current) observer.observe(box.current);
    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
      timers = [];
    };
  }, [run]);

  return (
    <div className="typing-wrap">
      <button ref={box} type="button" className="typing" onClick={onOpen} aria-label="Try a JavaScript challenge">
        <span className="typing-top">
          <span className="dots">
            <i />
            <i />
            <i />
          </span>
          even.js
          <span aria-hidden="true" />
        </span>
        <pre aria-hidden="true">
          <span className="ln">1</span>
          {tokens("function isEven(n) {")}
          {"\n"}
          <span className="ln">2</span>
          {tokens(line)}
          {typing && <span className="caret" />}
          {"\n"}
          <span className="ln">3</span>
          {"}"}
        </pre>
        <span className="typing-bottom">
          <span className={`typing-status ${fixed ? "ok" : ""}`} aria-live="polite">
            {fixed ? <CircleCheck size={15} /> : <CircleX size={15} />}
            {fixed ? "4 / 4 tests pass" : "isEven(4) returns false"}
          </span>
          <span className="go">
            Try it <ArrowRight size={14} />
          </span>
        </span>
      </button>
      {fixed && (
        <button type="button" className="ghost replay" onClick={() => setRun(run + 1)} aria-label="Replay the demo">
          <RotateCcw size={13} /> Replay
        </button>
      )}
    </div>
  );
}
