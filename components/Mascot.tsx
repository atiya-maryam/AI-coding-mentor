"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { setMood, useMood, type Mood } from "@/lib/mascot";

const PipCanvas = dynamic(() => import("./PipCanvas"), { ssr: false });

type Props = {
  size?: number;
  /** Follow the pointer. Off for small inline mascots. */
  track?: boolean;
  /** Wave once when mounted. */
  greet?: boolean;
  /** Fixed mood instead of the shared app mood. */
  mood?: Mood;
  className?: string;
};

const labels: Record<Mood, string> = {
  idle: "Pip, the mentor robot",
  wave: "Pip, the mentor robot, waving hello",
  typing: "Pip, the mentor robot, typing",
  thinking: "Pip, the mentor robot, thinking",
  curious: "Pip, the mentor robot, looking curious",
  celebrate: "Pip, the mentor robot, celebrating",
};

let webgl: boolean | undefined;
function hasWebGL() {
  if (webgl === undefined) {
    try {
      const c = document.createElement("canvas");
      const ctx = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
      // Software renderers (no GPU) make live 3D slow enough to stall the page; use the static Pip.
      const info = ctx?.getExtension("WEBGL_debug_renderer_info");
      const renderer = info ? String(ctx?.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
      webgl = Boolean(ctx) && !/swiftshader|llvmpipe|software|basic render/i.test(renderer);
      ctx?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

// Static Pip for browsers without WebGL.
function PipFlat() {
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">
      <ellipse cx="100" cy="188" rx="40" ry="6" fill="#4a3524" opacity="0.18" />
      <rect x="70" y="128" width="60" height="52" rx="26" fill="#f6f2ea" />
      <circle cx="100" cy="148" r="8" fill="#ef6a1f" />
      <path d="M38 86a62 62 0 0 1 124 0" fill="none" stroke="#26272b" strokeWidth="8" />
      <rect x="40" y="40" width="120" height="96" rx="38" fill="#ef6a1f" />
      <rect x="54" y="58" width="92" height="62" rx="14" fill="#0d0e12" />
      <ellipse cx="80" cy="86" rx="9" ry="11" fill="#fff2df" />
      <ellipse cx="120" cy="86" rx="9" ry="11" fill="#fff2df" />
      <path d="M90 104 q10 8 20 0" fill="none" stroke="#fff2df" strokeWidth="4" strokeLinecap="round" />
      <rect x="26" y="70" width="22" height="34" rx="10" fill="#26272b" />
      <rect x="152" y="70" width="22" height="34" rx="10" fill="#26272b" />
    </svg>
  );
}

export default function Mascot({ size = 160, track = true, greet = false, mood: fixed, className = "" }: Props) {
  const shared = useMood();
  const mood = fixed ?? shared;
  const [gl] = useState(() => typeof document !== "undefined" && hasWebGL());
  useEffect(() => {
    if (greet) setMood("wave", 2400);
  }, [greet]);
  return (
    <div
      className={`mascot mood-${mood} ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={labels[mood]}
      data-mood={mood}
    >
      {gl ? <PipCanvas mood={mood} track={track} size={size} /> : <PipFlat />}
    </div>
  );
}
