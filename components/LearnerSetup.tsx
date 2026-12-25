"use client";

import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BriefcaseBusiness,
  Bug,
  ChevronDown,
  Layers3,
  Sparkles,
} from "lucide-react";
import { type LearnerProfile, profileSchema } from "@/lib/types";

const languages = ["Python", "JavaScript", "TypeScript", "C++", "Java", "Go", "Rust", "HTML/CSS", "SQL"];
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
  const [goal, setGoal] = useState(profile?.goal || "concept");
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

  return (
    <div className="setup">
      <div className="intro">
        <p className="eyebrow">
          <span className="accent-line" /> Your coding workspace
        </p>
        <h1>
          Learn to code,
          <br />
          <span>at your pace.</span>
        </h1>
        <p>
          Ask a question, work through a hint, and test your own fix. Get explanations in English, Urdu
          or Roman Urdu.
        </p>
        <button
          type="button"
          className="preview"
          onClick={openLab}
          aria-label="Try a JavaScript challenge"
        >
          <span className="preview-top">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>{" "}
            even.js <ArrowUpRight size={18} />
          </span>
          <code>
            <span>
              <em>1</em>
              <b>function</b> <strong>isEven</strong>(n) {"{"}
            </span>
            <span>
              <em>2</em>
              {"  "}
              <b>return</b> n % <i>2</i> === <i>1</i>;
            </span>
            <span>
              <em>3</em>
              {"}"}
            </span>
          </code>
          <span className="preview-bottom">
            Can you spot the bug?{" "}
            <span>
              Try it <ArrowRight size={15} />
            </span>
          </span>
        </button>
      </div>
      <form className="panel setup-form" onSubmit={submit}>
        <div className="row between">
          <h2>{profile ? "Edit your session" : "Set up your session"}</h2>
          {onCancel && (
            <button className="link" type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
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
        {language === "Other" && (
          <label>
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
                onClick={() => setLevel(item)}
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
              <button type="button" key={id} onClick={() => setGoal(id)} aria-pressed={id === goal}>
                <Icon size={19} />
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
          <Sparkles size={18} />
          {profile ? "Save session" : "Start mentoring"}
          <ArrowRight size={18} />
        </button>
      </form>
    </div>
  );
}
