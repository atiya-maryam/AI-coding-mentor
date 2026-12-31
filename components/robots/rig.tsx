"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { RootState } from "@react-three/fiber";

// three.js r188 logs deprecation notices from inside React Three Fiber. They are not actionable here.
if (typeof window !== "undefined" && !(window as { __threeQuiet?: boolean }).__threeQuiet) {
  (window as { __threeQuiet?: boolean }).__threeQuiet = true;
  const warn = console.warn.bind(console);
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === "string" && /^THREE\.(Clock|WebGLShadowMap)/.test(args[0])) return;
    warn(...args);
  };
}

/* ---------------- Materials: orange, white, charcoal ---------------- */

export function useMats() {
  return useMemo(() => {
    const physical = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p);
    const glow = (color: string, intensity = 2.4) =>
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, toneMapped: false });
    return {
      orange: physical({ color: "#ef6a1f", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.2 }),
      orangeMatte: physical({ color: "#e0611c", roughness: 0.55, clearcoat: 0.3 }),
      white: physical({ color: "#f6f2ea", roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }),
      whiteSoft: physical({ color: "#ece6dc", roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color("#ffffff") }),
      charcoal: physical({ color: "#26272b", roughness: 0.32, metalness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
      charcoalMatte: physical({ color: "#1d1e22", roughness: 0.7, metalness: 0.2 }),
      chrome: physical({ color: "#d9d6d0", roughness: 0.14, metalness: 1 }),
      visor: physical({ color: "#0d0e12", roughness: 0.04, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.02 }),
      eye: glow("#fff2df", 2.6),
      eyeOrange: glow("#ff8a3d", 2.8),
      screen: glow("#ffd9b8", 1.1),
      code: glow("#ff9a52", 2),
      codeWhite: glow("#fff4e8", 1.6),
    };
  }, []);
}

/* ---------------- Cursor tracking (global, across every canvas) ---------------- */

const cursor = { x: 0, y: 0, seen: false, moved: 0 };

export function useGlobalCursor() {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      cursor.x = e.clientX;
      cursor.y = e.clientY;
      cursor.seen = true;
      cursor.moved = performance.now();
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
}

// A point of interest (the typing caret, the output panel). Wins over the cursor while newer.
const gaze = { x: 0, y: 0, at: -1e9 };

/** Ask every robot to look at a screen point (client coordinates). */
export function lookAt(x: number, y: number) {
  gaze.x = x;
  gaze.y = y;
  gaze.at = performance.now();
}

const clamp = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v));
export const damp = THREE.MathUtils.damp;

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Per-robot animation state: gaze target relative to this canvas, blink openness,
 * time and a motion scale (smaller when the user prefers reduced motion).
 */
export function useRig(seed = 0, track = true) {
  const s = useRef({ next: 1.2 + seed * 0.7, start: -10, double: false, gx: 0, gy: 0 });
  const motion = useMemo(() => (reduced() ? 0.25 : 1), []);
  return (state: RootState, delta: number) => {
    const t = state.clock.elapsedTime + seed * 3.1;
    const r = state.gl.domElement.getBoundingClientRect();
    let tx = 0;
    let ty = 0;
    const wall = performance.now();
    const focus = gaze.at > cursor.moved && wall - gaze.at < 4000 ? gaze : cursor.seen ? cursor : null;
    const idle = !track || !focus || wall - Math.max(cursor.moved, gaze.at) > 3500;
    if (idle) {
      // Looks around when nothing is happening.
      tx = Math.sin(t * 0.7) * 0.45 + Math.sin(t * 1.9) * 0.08;
      ty = Math.sin(t * 0.5 + 1) * 0.2;
    } else {
      tx = clamp((focus.x - (r.left + r.width / 2)) / (window.innerWidth * 0.32));
      ty = clamp(-(focus.y - (r.top + r.height * 0.38)) / (window.innerHeight * 0.32));
    }
    const g = s.current;
    g.gx = damp(g.gx, tx, 11, delta);
    g.gy = damp(g.gy, ty, 11, delta);

    // Natural blinking: random 2.4–5.8 s gaps, occasional double blink.
    const now = state.clock.elapsedTime;
    if (now > g.next) {
      g.start = now;
      g.double = Math.random() < 0.18;
      g.next = now + 2.4 + Math.random() * 3.4;
    }
    const blinkAt = (d: number) => (d >= 0 && d < 0.15 ? Math.sin((d / 0.15) * Math.PI) : 0);
    const d = now - g.start;
    const closed = Math.max(blinkAt(d), g.double ? blinkAt(d - 0.24) : 0);
    return { t, ax: g.gx, ay: g.gy, blink: 1 - closed * 0.94, motion };
  };
}

/** 0→1→0 envelope that plays for `length` seconds every `period` seconds. */
export function pulse(t: number, period: number, length: number, offset = 0) {
  const p = (((t + offset) % period) + period) % period;
  if (p > length) return 0;
  const x = p / length;
  return Math.sin(x * Math.PI) ** 2 * (x < 0.5 ? 1 : 1);
}

/** Enables shadows on every mesh in the group. */
export function Shadowed({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    ref.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  });
  return <group ref={ref}>{children}</group>;
}
