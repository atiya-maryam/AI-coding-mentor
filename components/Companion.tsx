"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { EyeOff, LocateFixed, Minimize2 } from "lucide-react";
import Mascot from "./Mascot";
import { currentMood, useMood, type Mood } from "@/lib/mascot";
import { lookAt } from "./robots/rig";
import { place, type Box, type Point } from "@/lib/companion-place";
import { setCompanionMode, useCompanionMode } from "@/lib/companion";

// The 3D canvas renders at one size and is scaled with a transform (no WebGL resize).
const CANVAS = 128;
const PAD = 10; // safe distance from anything readable or clickable

type Ctx = { key: string; anchor: Box; point: Point; gaze?: Point };

const vis = (el: Element | null | undefined): el is HTMLElement => !!el && el.getClientRects().length > 0;
const box = (r: DOMRect): Box => ({ x: r.left, y: r.top, w: r.width, h: r.height });
function textRect(el: Element) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const r = range.getBoundingClientRect();
  return r.width || r.height ? r : null;
}
const first = (root: ParentNode, sel: string) => [...root.querySelectorAll(sel)].find(vis);

/** Where the learner is working right now. */
function resolve(mood: Mood): Ctx | null {
  const main = document.querySelector(".shell-main");
  if (!main) return null;
  const active = document.activeElement;

  const lab = first(main, ".lab");
  if (lab) {
    const running = lab.querySelector(".run-spinner");
    const out = first(lab, ".console .table-scroll") ?? first(lab, ".runbar");
    if (out && (running || mood === "celebrate" || mood === "curious")) {
      const r = out.getBoundingClientRect();
      const p = { x: r.right, y: r.top + Math.min(r.height / 2, 90) };
      return { key: "output", anchor: box(r), point: p, gaze: { x: r.left + r.width * 0.6, y: r.top + 30 } };
    }
    const editor = first(lab, ".cm-editor");
    if (editor) {
      const er = editor.getBoundingClientRect();
      const typing = editor.contains(active);
      const line = typing ? editor.querySelector(".cm-activeLine") : null;
      const lt = line ? textRect(line) : null;
      // Follow the active line, a little to the right of where the text ends.
      const p = lt ? { x: lt.right, y: lt.top + lt.height / 2 } : { x: er.left + er.width * 0.55, y: er.top + 48 };
      return { key: typing ? "editor-typing" : "editor", anchor: box(er), point: p, gaze: lt ? p : undefined };
    }
  }

  const chat = first(main, ".chat");
  if (chat) {
    const reply = first(chat, ".streaming") ?? first(chat, ".thinking");
    if (reply) {
      const r = reply.getBoundingClientRect();
      const body = chat.querySelector(".chat-body")!.getBoundingClientRect();
      return { key: "chat-reply", anchor: box(body), point: { x: r.right, y: Math.min(r.top + 40, body.bottom - 40) } };
    }
    const entry = first(chat, ".entry");
    if (entry) {
      const r = entry.getBoundingClientRect();
      const typing = entry.contains(active);
      return {
        key: typing ? "chat-typing" : "chat",
        anchor: box(r),
        point: { x: r.right - 40, y: r.top },
        gaze: typing ? { x: r.left + r.width * 0.35, y: r.top + 24 } : undefined,
      };
    }
  }

  if (active instanceof HTMLElement && main.contains(active) && active.matches("input, textarea, select")) {
    const r = active.getBoundingClientRect();
    const p = { x: r.right, y: r.top + r.height / 2 };
    return { key: "field", anchor: box(r), point: p, gaze: p };
  }

  const area = [".setup-form", ".welcome-card", ".settings-form", ".page-head"]
    .map((s) => first(main, s))
    .find(Boolean);
  if (area) {
    const r = area.getBoundingClientRect();
    return { key: "page", anchor: box(r), point: { x: r.right, y: Math.max(r.top, 0) + 60 } };
  }
  return null;
}

const TEXT =
  "p, li, h1, h2, h3, h4, td, th, label, legend, pre, .cm-line, .bar-label, .bar-value, kbd, .eyebrow, strong, b, span.muted";
const SOLID =
  "button, a, input, textarea, select, summary, [role=separator], [role=tab], .cm-gutters, .mascot, .stat-icon, .heat, .bar-track, .progress, .prog-ring, .lc-cases li, .note, .notice, .success, .hint, img";

/** Everything Pip must not cover, padded by a safe distance. */
function obstacles(self: Element | null): Box[] {
  const vw = innerWidth;
  const vh = innerHeight;
  const out: Box[] = [];
  const add = (r: DOMRect | null) => {
    if (!r || r.width <= 0 || r.height <= 0 || r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) return;
    out.push({ x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 });
  };
  const main = document.querySelector(".shell-main");
  if (main) {
    for (const el of main.querySelectorAll(SOLID)) if (!self?.contains(el)) add(el.getBoundingClientRect());
    for (const el of main.querySelectorAll(TEXT)) {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh || !r.width) continue;
      // Measure the text itself, not the block, so empty space around short lines stays usable.
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const line of range.getClientRects()) add(line);
    }
  }
  // The sidebar, mobile top bar and any open menus are off limits (except the dock slots).
  for (const el of document.querySelectorAll(".sidebar, .shell-top, .profile-menu, .history[data-open=true]")) {
    if (vis(el)) add(el.getBoundingClientRect());
  }
  return out;
}

function dock(): { x: number; y: number; size: number } | null {
  for (const el of document.querySelectorAll("[data-pip-dock]")) {
    const r = el.getBoundingClientRect();
    if (!vis(el) || r.left < 0 || r.right > innerWidth || r.width < 36 || r.height < 36) continue;
    const size = Math.min(r.width, r.height, 120);
    return { x: r.left + (r.width - size) / 2, y: r.top + (r.height - size) / 2, size };
  }
  return null;
}

export default function Companion() {
  const mode = useCompanionMode();
  const mood = useMood();
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [mini, setMini] = useState<{ x: number; y: number; size: number } | null>(null);
  const [pinned, setPinned] = useState(false);
  const sim = useRef({
    x: 0, y: 0, size: CANVAS, vx: 0, vy: 0, vs: 0,
    tx: 0, ty: 0, ts: CANVAS,
    placed: false, frame: 0, settled: false, context: "",
    drag: null as null | { dx: number; dy: number; sx: number; sy: number; id: number },
    pin: null as null | { x: number; y: number; key: string },
    schedule: () => {},
  });

  useEffect(() => {
    if (mode !== "on") return;
    const s = sim.current;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let last = performance.now();
    let queued = 0;

    const apply = () => {
      const el = root.current;
      const b = body.current;
      if (!el || !b) return;
      el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`;
      el.style.width = el.style.height = `${s.size.toFixed(1)}px`;
      b.style.transform = `scale(${(s.size / CANVAS).toFixed(4)})`;
      const settled = !s.drag && Math.hypot(s.tx - s.x, s.ty - s.y) < 1.5 && Math.hypot(s.vx, s.vy) < 8;
      if (settled !== s.settled) {
        s.settled = settled;
        // Only clickable (for dragging) when resting in free space, so it never steals a click mid-flight.
        el.style.pointerEvents = settled ? "auto" : "none";
        el.dataset.settled = String(settled);
      }
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (s.drag || reduce.matches) {
        if (!s.drag) [s.x, s.y, s.size] = [s.tx, s.ty, s.ts];
        s.vx = s.vy = s.vs = 0;
      } else {
        // Critically damped-ish spring: quick, no wobble.
        const k = 260;
        const c = 2 * Math.sqrt(k) * 0.92;
        s.vx += (k * (s.tx - s.x) - c * s.vx) * dt;
        s.vy += (k * (s.ty - s.y) - c * s.vy) * dt;
        s.vs += (k * (s.ts - s.size) - c * s.vs) * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.size += s.vs * dt;
      }
      apply();
      const moving = s.drag || Math.hypot(s.tx - s.x, s.ty - s.y) > 0.3 || Math.abs(s.ts - s.size) > 0.3;
      s.frame = moving ? requestAnimationFrame(step) : 0;
    };
    const kick = () => {
      if (!s.frame) {
        last = performance.now();
        s.frame = requestAnimationFrame(step);
      }
    };

    const recompute = () => {
      queued = 0;
      if (s.drag) return;
      const ctx = resolve(currentMood());
      const small = innerWidth < 760;
      const sizes = small ? [84, 60] : [CANVAS, 96];
      let target: { x: number; y: number; size: number } | null = null;
      if (s.pin && ctx && s.pin.key === ctx.key) {
        target = {
          x: Math.min(Math.max(s.pin.x, 8), innerWidth - sizes[0] - 8),
          y: Math.min(Math.max(s.pin.y, 8), innerHeight - sizes[0] - 8),
          size: sizes[0],
        };
      } else {
        if (s.pin) {
          s.pin = null;
          setPinned(false);
        }
        if (ctx) {
          target = place({
            anchor: ctx.anchor,
            point: ctx.point,
            obstacles: obstacles(root.current),
            viewport: { w: innerWidth, h: innerHeight },
            sizes,
            current: s.placed ? { x: s.tx, y: s.ty } : null,
          });
          if (ctx.gaze) lookAt(ctx.gaze.x, ctx.gaze.y);
        }
        target ??= dock();
      }
      if (!target) return;
      s.context = ctx?.key ?? "dock";
      if (root.current) root.current.dataset.context = s.context;
      [s.tx, s.ty, s.ts] = [target.x, target.y, target.size];
      if (!s.placed) {
        // First placement: appear in place, then follow from there.
        [s.x, s.y, s.size] = [s.tx, s.ty, s.ts];
        s.placed = true;
        root.current?.setAttribute("data-ready", "true");
      }
      kick();
    };
    const schedule = () => {
      if (!queued) queued = requestAnimationFrame(recompute);
    };
    s.schedule = schedule;

    const events: [EventTarget, string][] = [
      [window, "resize"], [window, "scroll"], [document, "focusin"], [document, "focusout"],
      [document, "keyup"], [document, "selectionchange"], [document, "pointerup"], [window, "pointermove"],
    ];
    for (const [t, e] of events) t.addEventListener(e, schedule, { passive: true, capture: true });
    const timer = setInterval(schedule, 400);
    schedule();
    return () => {
      for (const [t, e] of events) t.removeEventListener(e, schedule, { capture: true });
      clearInterval(timer);
      cancelAnimationFrame(queued);
      cancelAnimationFrame(s.frame);
      s.frame = 0;
      s.placed = false;
    };
  }, [mode]);

  // New page or new mood (thinking, curious, celebrate): move to the relevant area.
  useEffect(() => {
    sim.current.schedule();
    const later = setTimeout(() => sim.current.schedule(), 350);
    return () => clearTimeout(later);
  }, [pathname, mood]);

  // Minimized: a small Pip in the dock slot.
  useEffect(() => {
    if (mode !== "min") return;
    const update = () => setMini(dock());
    update();
    const t = setInterval(update, 500);
    window.addEventListener("resize", update);
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", update);
    };
  }, [mode]);

  if (mode === "off") return null;
  if (mode === "min")
    return mini ? (
      <button
        className="companion-mini"
        style={{ transform: `translate3d(${mini.x}px, ${mini.y}px, 0)`, width: mini.size, height: mini.size }}
        onClick={() => setCompanionMode("on")}
        aria-label="Show Pip"
        title="Show Pip"
      >
        <span className="companion-body" style={{ transform: `scale(${mini.size / CANVAS})` }}>
          <Mascot size={CANVAS} />
        </span>
      </button>
    ) : null;

  const s = sim.current;
  return (
    <div
      ref={root}
      className="companion"
      data-ready="false"
      data-settled="false"
      role="group"
      aria-label="Pip companion"
      onPointerDown={(e) => {
        if ((e.target as Element).closest(".pip-tools")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        s.drag = { dx: e.clientX - s.x, dy: e.clientY - s.y, sx: e.clientX, sy: e.clientY, id: e.pointerId };
        e.currentTarget.dataset.dragging = "true";
        s.schedule();
      }}
      onPointerMove={(e) => {
        if (!s.drag || s.drag.id !== e.pointerId) return;
        s.x = s.tx = Math.min(Math.max(e.clientX - s.drag.dx, 8), innerWidth - s.size - 8);
        s.y = s.ty = Math.min(Math.max(e.clientY - s.drag.dy, 8), innerHeight - s.size - 8);
        e.currentTarget.style.transform = `translate3d(${s.x}px, ${s.y}px, 0)`;
      }}
      onPointerUp={(e) => {
        if (!s.drag) return;
        const start = s.drag;
        s.drag = null;
        delete e.currentTarget.dataset.dragging;
        // A real drag (not a tap): stay where the learner put Pip until the kind of work changes.
        if (Math.hypot(e.clientX - start.sx, e.clientY - start.sy) > 4) {
          s.pin = { x: s.x, y: s.y, key: s.context };
          setPinned(true);
        }
        s.schedule();
      }}
    >
      <div ref={body} className="companion-body">
        <Mascot size={CANVAS} greet />
      </div>
      <div className="pip-tools">
        {pinned && (
          <button
            aria-label="Let Pip follow your work"
            title="Follow my work"
            onClick={() => {
              s.pin = null;
              setPinned(false);
              s.schedule();
            }}
          >
            <LocateFixed size={14} />
          </button>
        )}
        <button aria-label="Minimize Pip" title="Minimize" onClick={() => setCompanionMode("min")}>
          <Minimize2 size={14} />
        </button>
        <button aria-label="Hide Pip" title="Hide (turn back on in Settings)" onClick={() => setCompanionMode("off")}>
          <EyeOff size={14} />
        </button>
      </div>
    </div>
  );
}
