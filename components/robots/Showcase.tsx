"use client";

import { useEffect, useState } from "react";
import { Check, Maximize2, X } from "lucide-react";
import Stage from "./Stage";
import { Atlas, Byte, Kit, Orbit, Pip, Sage } from "./Robots";

export const robots = [
  {
    id: "orbit",
    name: "Orbit",
    kind: "Floating AI companion",
    blurb: "A hovering pearl-white sphere with an orange orbit ring and free-floating hands. Calm and premium.",
    moves: "Hovers, tilts toward the cursor, waves and presents with its floating hands.",
    Model: Orbit,
  },
  {
    id: "atlas",
    name: "Atlas",
    kind: "Realistic humanoid",
    blurb: "A sculpted humanoid bust with articulated shoulders, elbows, wrists and fingers.",
    moves: "Breathes, turns at the neck, waves with finger motion and gestures while explaining.",
    Model: Atlas,
  },
  {
    id: "pip",
    name: "Pip",
    kind: "Cute robot with headphones",
    blurb: "A rounded orange robot wearing studio headphones with a light that pulses to the beat.",
    moves: "Bobs to music, tilts its head, blinks with a smile and waves.",
    Model: Pip,
  },
  {
    id: "kit",
    name: "Kit",
    kind: "Miniature robotic fox",
    blurb: "A small orange and white fox with jointed legs, twitching ears and a segmented tail.",
    moves: "Turns its head to follow you, wags its tail, twitches its ears and lifts a paw.",
    Model: Kit,
  },
  {
    id: "sage",
    name: "Sage",
    kind: "Futuristic robotic owl",
    blurb: "A charcoal owl with glowing orange eyes and layered white wings, perched on a branch.",
    moves: "Swivels its whole head to watch you, tilts curiously and flaps its wings.",
    Model: Sage,
  },
  {
    id: "byte",
    name: "Byte",
    kind: "Robot working on a laptop",
    blurb: "A focused desk robot typing on a laptop whose screen lights its face, with a coffee mug.",
    moves: "Types, glances up at you, scrolls code and pumps a fist when the build passes.",
    Model: Byte,
  },
] as const;

const KEY = "mentor.robot-choice.v1";

export default function Showcase() {
  const [open, setOpen] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setChosen(localStorage.getItem(KEY)), 0);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  function choose(id: string) {
    setChosen(id);
    localStorage.setItem(KEY, id);
  }
  const focus = robots.find((r) => r.id === open);
  const pick = robots.find((r) => r.id === chosen);

  return (
    <main className="rp">
      <header className="rp-head">
        <p className="rp-eyebrow">AI Coding Mentor · Mascot options</p>
        <h1>Choose your mentor robot</h1>
        <p className="rp-lead">
          Six real-time 3D designs in orange, white and charcoal. Move your cursor: each robot follows it, blinks
          and gestures on its own. Open one to rotate it in 3D.
        </p>
        {pick && (
          <p className="rp-pick" role="status">
            <Check size={16} /> You picked <b>{pick.name}</b>. Tell Kiro “use {pick.name}” to apply it to the site.
          </p>
        )}
      </header>
      <ul className="rp-grid">
        {robots.map((r, i) => (
          <li key={r.id} className="rp-card" data-chosen={chosen === r.id}>
            <Stage label={`${r.name}, ${r.kind}`}>
              <r.Model />
            </Stage>
            <div className="rp-body">
              <div className="rp-title">
                <span className="rp-num">0{i + 1}</span>
                <div>
                  <h2>{r.name}</h2>
                  <p>{r.kind}</p>
                </div>
              </div>
              <p className="rp-blurb">{r.blurb}</p>
              <p className="rp-moves">{r.moves}</p>
              <div className="rp-actions">
                <button className="rp-ghost" onClick={() => setOpen(r.id)} aria-label={`View ${r.name} in 3D`}>
                  <Maximize2 size={15} /> View in 3D
                </button>
                <button className="rp-choose" onClick={() => choose(r.id)} aria-pressed={chosen === r.id}>
                  {chosen === r.id ? (
                    <>
                      <Check size={15} /> Selected
                    </>
                  ) : (
                    `Choose ${r.name}`
                  )}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {focus && (
        <div className="rp-modal" role="dialog" aria-modal="true" aria-label={`${focus.name} 3D view`}>
          <div className="rp-modal-card">
            <div className="rp-modal-head">
              <div>
                <h2>{focus.name}</h2>
                <p>{focus.kind} · drag to rotate, scroll to zoom</p>
              </div>
              <button className="rp-ghost" onClick={() => setOpen(null)} aria-label="Close" autoFocus>
                <X size={17} />
              </button>
            </div>
            <Stage large label={`${focus.name} 3D view`}>
              <focus.Model />
            </Stage>
            <div className="rp-actions">
              <p className="rp-moves">{focus.moves}</p>
              <button className="rp-choose" onClick={() => choose(focus.id)} aria-pressed={chosen === focus.id}>
                {chosen === focus.id ? "Selected" : `Choose ${focus.name}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
