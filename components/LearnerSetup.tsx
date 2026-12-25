"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  Bug,
  ChevronDown,
  LayoutDashboard,
  Layers3,
  Sparkles,
} from "lucide-react";
import { type LearnerProfile, profileSchema } from "@/lib/types";
import TypingDemo from "./TypingDemo";

// The mascot is decorative here; load it after the form.
const Mascot = dynamic(() => import("./Mascot"), {
  ssr: false,
  loading: () => <div style={{ width: 132, height: 132 }} />,
});

const languages = ["Python", "JavaScript", "TypeScript", "C++", "Java", "Go", "Rust", "HTML/CSS", "SQL"];
const cards = [
  { name: "Python", tag: "Py", color: "#3b82f6" },
  { name: "JavaScript", tag: "JS", color: "#d4a20a" },
  { name: "TypeScript", tag: "TS", color: "#2563eb" },
  { name: "Java", tag: "Jv", color: "#dc6b19" },
  { name: "C++", tag: "C+", color: "#6366f1" },
  { name: "Go", tag: "Go", color: "#0891b2" },
];
const goals = [
  { id: "concept", title: "Learn a concept", icon: BookOpen },
  { id: "debug", title: "Debug code", icon: Bug },
  { id: "project", title: "Build a project", icon: Layers3 },
  { id: "interview", title: "Interview prep", icon: BriefcaseBusiness },
] as const;

type Props = {
  initialProfile?: LearnerProfile;
  /** Saved preferences from settings, used when there is no current session. */
  defaults?: Partial<LearnerProfile>;
  onStart: (profile: LearnerProfile) => void;
  openLab: () => void;
  onCancel?: () => void;
};

export default function LearnerSetup(props: Props) {
  // Remount when saved preferences arrive so the form picks them up.
  return <SetupForm key={JSON.stringify(props.defaults ?? null)} {...props} />;
}

function SetupForm({ initialProfile, defaults, onStart, openLab, onCancel }: Props) {
  const profile = initialProfile;
  const start = initialProfile ?? defaults;
  const selected = start?.language || "Python";
  const [language, setLanguage] = useState(languages.includes(selected) ? selected : "Other");
  const [level, setLevel] = useState(start?.skillLevel || "beginner");
  const [goal, setGoal] = useState(start?.goal || "concept");
  const [touched, setTouched] = useState({ level: Boolean(start), goal: Boolean(start) });
  const [error, setError] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = profileSchema.safeParse({
      language: language === "Other" ? data.get("custom") : language,
      goal,
      skillLevel: level,
      explainIn: data.get("explainIn"),
      customGoal: data.get("topic"),
    });
    if (result.success) onStart(result.data);
    else setError("Enter a programming language using letters, numbers or symbols like + and #.");
  }

  // Progress through the three onboarding steps as the learner makes choices.
  const steps = [
    { label: "Language", done: true },
    { label: "Level and goal", done: touched.level && touched.goal },
    { label: "Focus", done: false },
  ];
  const current = steps.findIndex((s) => !s.done);

  return (
    <div className="setup">
      <section className="hero" aria-labelledby="hero-title">
        <p className="eyebrow rise">
          <span className="accent-line" /> Your AI coding workspace
        </p>
        <h1 id="hero-title" className="rise rise-1">
          Learn to code,
          <br />
          <span className="grad">at your pace.</span>
        </h1>
        <p className="hero-lead rise rise-2">
          Ask a question, work through a hint, then test your own fix in a real sandbox. Explanations in
          English, Urdu or Roman Urdu.
        </p>
        <div className="hero-cta rise rise-3">
          <a className="primary" href="#setup">
            <Sparkles size={16} /> Set up a session
          </a>
          <button type="button" className="quiet" onClick={openLab}>
            Try a challenge <ArrowRight size={15} />
          </button>
          <Link className="ghost" href="/dashboard">
            <LayoutDashboard size={15} /> Dashboard
          </Link>
        </div>
        <div className="hero-visual rise rise-4">
          <Mascot size={132} greet />
          <TypingDemo onOpen={openLab} />
        </div>
      </section>

      <form id="setup" className="panel setup-form rise rise-2" onSubmit={submit}>
        <ol className="steps" aria-label="Setup progress">
          {steps.map((s, i) => (
            <li key={s.label} data-state={s.done ? "done" : i === current ? "current" : "todo"}>
              {i + 1}. {s.label}
            </li>
          ))}
        </ol>
        <div className="row between form-head">
          <div>
            <h2>{profile ? "Edit your session" : "Set up your session"}</h2>
            <p>Takes about ten seconds. You can change it any time.</p>
          </div>
          {onCancel && (
            <button className="link" type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>

        <fieldset>
          <legend>Pick a language</legend>
          <div className="lang-cards">
            {cards.map((c) => (
              <button
                key={c.name}
                type="button"
                className="lang-card"
                aria-pressed={language === c.name}
                onClick={() => setLanguage(c.name)}
              >
                <span className="lang-badge" style={{ background: c.color }} aria-hidden="true">
                  {c.tag}
                </span>
                {c.name}
              </button>
            ))}
          </div>
          <div className="two">
            <label>
              Programming language
              <span className="select">
                <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {[...languages, "Other"].map((lang) => (
                    <option key={lang}>{lang}</option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </span>
            </label>
            <label>
              Explain in
              <span className="select">
                <select name="explainIn" defaultValue={start?.explainIn || "auto"}>
                  <option value="auto">Auto-detect</option>
                  <option value="english">English</option>
                  <option value="roman-urdu">Roman Urdu</option>
                  <option value="urdu">Urdu</option>
                </select>
                <ChevronDown size={16} />
              </span>
            </label>
          </div>
        </fieldset>
        {language === "Other" && (
          <label className="rise">
            Custom language
            <input
              name="custom"
              required
              maxLength={40}
              defaultValue={languages.includes(selected) ? "" : selected}
              placeholder="e.g. Kotlin"
            />
          </label>
        )}
        <fieldset>
          <legend>Experience level</legend>
          <div className="segments">
            {(["beginner", "intermediate", "advanced"] as const).map((item, index) => (
              <button
                key={item}
                type="button"
                aria-pressed={level === item}
                onClick={() => {
                  setLevel(item);
                  setTouched((t) => ({ ...t, level: true }));
                }}
              >
                <span className={`bars level-${index}`} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                {item}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>What’s your goal?</legend>
          <div className="two goals">
            {goals.map(({ id, title, icon: Icon }) => (
              <button
                type="button"
                key={id}
                onClick={() => {
                  setGoal(id);
                  setTouched((t) => ({ ...t, goal: true }));
                }}
                aria-pressed={id === goal}
              >
                <Icon size={18} />
                {title}
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Focus topic <span className="muted">(optional)</span>
          <input
            maxLength={300}
            name="topic"
            defaultValue={profile?.customGoal}
            placeholder="e.g. Loops, recursion or a tricky error"
          />
        </label>
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
        <button type="submit" className="primary wide">
          <Sparkles size={17} />
          {profile ? "Save session" : "Start mentoring"}
          <ArrowRight size={17} />
        </button>
      </form>
    </div>
  );
}
