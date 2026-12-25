"use client";

import { useEffect, useId, useRef } from "react";
import { setMood, useMood, type Mood } from "@/lib/mascot";

type Props = {
  size?: number;
  /** Follow the pointer with the eyes. Off for small inline mascots. */
  track?: boolean;
  /** Wave once when mounted. */
  greet?: boolean;
  /** Fixed mood instead of the shared app mood. */
  mood?: Mood;
  className?: string;
};

const labels: Record<Mood, string> = {
  idle: "Nova, the mentor robot",
  wave: "Nova, the mentor robot, waving hello",
  thinking: "Nova, the mentor robot, thinking",
  curious: "Nova, the mentor robot, looking curious",
  celebrate: "Nova, the mentor robot, celebrating",
};

// An original robot drawn in SVG. All motion uses transform and opacity.
export default function Mascot({ size = 160, track = true, greet = false, mood: fixed, className = "" }: Props) {
  // Unique gradient ids: several mascots can be on a page, some inside hidden sections.
  const uid = useId().replace(/:/g, "");
  const shared = useMood();
  const mood = fixed ?? shared;
  const root = useRef<HTMLDivElement>(null);
  const eyes = useRef<SVGGElement>(null);

  useEffect(() => {
    if (greet) setMood("wave", 2400);
  }, [greet]);

  useEffect(() => {
    if (!track || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const move = (e: PointerEvent) => {
      const box = root.current?.getBoundingClientRect();
      if (!box) return;
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height * 0.42);
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, d / 400);
      x = (dx / d) * 5 * reach;
      y = (dy / d) * 3.5 * reach;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        eyes.current?.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, [track]);

  return (
    <div
      ref={root}
      className={`mascot mood-${mood} ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={labels[mood]}
      data-mood={mood}
    >
      <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id={`m-shell-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "var(--m-shell-a)" }} />
            <stop offset="1" style={{ stopColor: "var(--m-shell-b)" }} />
          </linearGradient>
          <linearGradient id={`m-visor-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b1030" />
            <stop offset="1" stopColor="#161c48" />
          </linearGradient>
          <radialGradient id={`m-glow-${uid}`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" style={{ stopColor: "var(--cyan)", stopOpacity: 0.55 }} />
            <stop offset="1" style={{ stopColor: "var(--cyan)", stopOpacity: 0 }} />
          </radialGradient>
        </defs>
        <ellipse className="m-shadow" cx="100" cy="186" rx="44" ry="6" />
        <g className="m-body">
          {/* Arms */}
          <g className="m-arm m-arm-left">
            <rect x="30" y="118" width="16" height="40" rx="8" fill={`url(#m-shell-${uid})`} />
          </g>
          <g className="m-arm m-arm-right">
            <rect x="154" y="118" width="16" height="40" rx="8" fill={`url(#m-shell-${uid})`} />
            <circle cx="162" cy="116" r="9" fill={`url(#m-shell-${uid})`} />
          </g>
          {/* Torso */}
          <rect x="52" y="112" width="96" height="62" rx="24" fill={`url(#m-shell-${uid})`} />
          <rect x="82" y="132" width="36" height="22" rx="8" className="m-chest" />
          <circle cx="100" cy="143" r="4" className="m-core" />
          {/* Head */}
          <g className="m-head">
            <line x1="100" y1="22" x2="100" y2="38" className="m-antenna" />
            <circle cx="100" cy="20" r="6" className="m-bulb" />
            <circle cx="100" cy="20" r="14" fill={`url(#m-glow-${uid})`} className="m-bulb-glow" />
            <rect x="40" y="36" width="120" height="84" rx="34" fill={`url(#m-shell-${uid})`} />
            <rect x="34" y="66" width="10" height="24" rx="5" className="m-ear" />
            <rect x="156" y="66" width="10" height="24" rx="5" className="m-ear" />
            <rect x="52" y="50" width="96" height="58" rx="26" fill={`url(#m-visor-${uid})`} />
            <g ref={eyes} className="m-eyes">
              <g className="m-eye">
                <ellipse cx="80" cy="78" rx="9" ry="11" className="m-pupil" />
              </g>
              <g className="m-eye">
                <ellipse cx="120" cy="78" rx="9" ry="11" className="m-pupil" />
              </g>
            </g>
            <path d="M86 96 Q100 104 114 96" className="m-mouth m-mouth-smile" />
            <path d="M92 98 Q100 94 108 98" className="m-mouth m-mouth-curious" />
            <ellipse cx="100" cy="98" rx="6" ry="4" className="m-mouth m-mouth-open" />
          </g>
          {/* Thinking dots */}
          <g className="m-think">
            <circle cx="158" cy="40" r="4" />
            <circle cx="170" cy="28" r="5" />
            <circle cx="184" cy="14" r="6" />
          </g>
          {/* Curious mark */}
          <text x="164" y="46" className="m-question">
            ?
          </text>
          {/* Celebration sparks */}
          <g className="m-sparks">
            <path d="M28 40 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z" />
            <path d="M172 54 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3z" />
            <path d="M160 14 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z" />
          </g>
        </g>
      </svg>
    </div>
  );
}
