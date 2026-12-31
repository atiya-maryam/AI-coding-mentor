"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { animate } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarCheck,
  Check,
  CheckCircle2,
  Flame,
  Grid3x3,
  Lock,
  MessageSquareText,
  Play,
  Target,
  TrendingUp,
} from "lucide-react";
import { exercises } from "@/lib/exercises";
import type { Snapshot } from "@/lib/learning";
import { summarize, type HeatCell } from "@/lib/stats";
import { useLearner } from "@/lib/use-learning";
import { applyTheme, storedTheme } from "@/lib/theme";
import { supabaseConfig } from "@/lib/supabase/config";
import { useProfile } from "@/lib/profile";
import NamePrompt from "./NamePrompt";

const Mascot = dynamic(() => import("./Mascot"), { ssr: false, loading: () => <div style={{ width: 96 }} /> });

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function greeting(now: Date) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** Counts up to `value`. The final text always equals the real number. */
function Counter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || value === 0 || reduced()) return;
    const controls = animate(0, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => (el.textContent = String(Math.round(v))),
    });
    return () => controls.stop();
  }, [value]);
  return <span ref={ref}>{value}</span>;
}

function Ring({ value, max, label, caption }: { value: number | null; max: number; label: string; caption: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value ?? 0));
    return () => cancelAnimationFrame(id);
  }, [value]);
  const r = 30;
  const c = 2 * Math.PI * r;
  const pct = max ? Math.min(1, shown / max) : 0;
  return (
    <div className="prog-ring">
      <div className="ring-box">
        <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
          <circle className="track" cx="38" cy="38" r={r} fill="none" strokeWidth="7" />
          <circle
            className="value"
            cx="38"
            cy="38"
            r={r}
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            opacity={value === null || value === 0 ? 0 : 1}
          />
        </svg>
        <b>{value === null ? "—" : label}</b>
      </div>
      <span>{caption}</span>
    </div>
  );
}

function Heatmap({ cells }: { cells: HeatCell[] }) {
  const today = cells.findLastIndex((c) => !c.future);
  const [active, setActive] = useState<number | null>(null);
  const cell = active === null ? null : cells[active];
  const total = cells.reduce((s, c) => s + c.count, 0);
  const fmt = (key: string) =>
    new Date(key + "T12:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  function key(e: React.KeyboardEvent) {
    const move = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    const next = Math.min(today, Math.max(0, (active ?? today) + move));
    setActive(next);
  }
  return (
    <div className="heat-wrap">
      <div
        className="heat"
        role="group"
        tabIndex={0}
        aria-label={`Activity heatmap, last 12 weeks, ${total} activities. Use arrow keys to inspect days.`}
        onKeyDown={key}
        onFocus={() => active === null && setActive(today)}
        onMouseLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
      >
        {cells.map((c, i) => (
          <span
            key={c.key}
            data-level={c.level}
            data-future={c.future}
            data-active={i === active}
            onMouseEnter={() => !c.future && setActive(i)}
          />
        ))}
      </div>
      <div className="heat-foot">
        <span aria-live="polite">
          {cell ? `${fmt(cell.key)}: ${cell.count} ${cell.count === 1 ? "activity" : "activities"}` : `${total} activities in 12 weeks`}
        </span>
        <span className="heat-scale" aria-hidden="true">
          Less <i /> <i /> <i /> <i /> <i /> More
        </span>
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="dash" aria-busy="true" role="status" aria-label="Loading dashboard">
      <div className="skeleton block tall" />
      <div className="dash-stats">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton block" />
        ))}
      </div>
      <div className="dash-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton block taller" />
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const learner = useLearner();
  const { name, ready: profileReady } = useProfile();
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [now] = useState(() => new Date());

  useEffect(() => {
    if (!learner) return;
    let live = true;
    learner.store
      .load()
      .then((snapshot) => {
        if (!live) return;
        setData(snapshot);
        // Apply an account's saved theme on a new device.
        if (learner.store.kind === "account" && storedTheme() !== snapshot.settings.theme) {
          applyTheme(snapshot.settings.theme);
        }
      })
      .catch(() => live && setError("Could not load your progress. Check your connection and refresh."));
    return () => {
      live = false;
    };
  }, [learner]);

  const stats = useMemo(() => (data ? summarize(data, exercises, now) : null), [data, now]);
  if (error)
    return (
      <p className="notice" role="alert">
        {error}
      </p>
    );
  if (!learner || !data || !stats) return <Skeleton />;

  const guest = learner.store.kind === "guest";
  const weekTotal = stats.week.reduce((sum, d) => sum + d.attempts + d.chats, 0);
  const peak = Math.max(1, ...stats.week.map((d) => d.attempts + d.chats));
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));
  const earned = stats.badges.filter((b) => b.earned).length;

  return (
    <div className="dash">
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "var(--violet-2)" }} />
            <stop offset="1" style={{ stopColor: "var(--cyan)" }} />
          </linearGradient>
        </defs>
      </svg>
      <section className="panel welcome-card rise">
        <div className="welcome-main">
          <Mascot size={96} greet />
          <div>
            <p className="eyebrow">Dashboard</p>
            <h1>
              {name ? `${stats.hasActivity ? "Welcome back" : "Welcome"}, ${name}!` : greeting(now)}
            </h1>
            <p className="muted">
              {stats.hasActivity
                ? `You have solved ${stats.solvedCount} of ${exercises.length} practice exercises.`
                : "Pick a challenge or ask the mentor a question. Your progress will appear here."}
            </p>
            {profileReady && !name && <NamePrompt />}
          </div>
        </div>
        {guest && (
          <p className="guest-note">
            Guest mode keeps progress in this browser.
            {supabaseConfig() && (
              <>
                {" "}
                <Link className="link" href="/signup">
                  Create an account
                </Link>{" "}
                to sync it.
              </>
            )}
          </p>
        )}
      </section>

      <section className="dash-stats" aria-label="Summary">
        <div className="stat panel rise rise-1">
          <span className={`stat-icon flame ${stats.streak > 0 ? "lit" : ""}`}>
            <Flame size={20} />
          </span>
          <div>
            <strong data-testid="streak">
              <Counter value={stats.streak} />
            </strong>
            <span className="muted">day streak</span>
          </div>
        </div>
        <div className="stat panel rise rise-2">
          <span className="stat-icon ok">
            <CheckCircle2 size={20} />
          </span>
          <div>
            <strong data-testid="solved">
              <Counter value={stats.solvedCount} />/{exercises.length}
            </strong>
            <span className="muted">exercises solved</span>
          </div>
        </div>
        <div className="stat panel rise rise-3">
          <span className="stat-icon">
            <TrendingUp size={20} />
          </span>
          <div>
            <strong data-testid="week-total">
              <Counter value={weekTotal} />
            </strong>
            <span className="muted">activities this week</span>
          </div>
        </div>
        <div className="stat panel rise rise-4">
          <span className="stat-icon cyan">
            <Award size={20} />
          </span>
          <div>
            <strong data-testid="badges">
              <Counter value={earned} />/{stats.badges.length}
            </strong>
            <span className="muted">achievements</span>
          </div>
        </div>
      </section>

      <div className="dash-grid">
        <section className="card panel">
          <h2>
            <Play size={17} /> Continue learning
          </h2>
          {stats.next ? (
            <>
              <p className="card-title">{stats.next.exercise.title}</p>
              <p className="muted">
                {stats.next.exercise.topic} · {stats.next.started ? "In progress" : "Not started"}
              </p>
              <div className="row wrap-row">
                <Link className="primary" href={`/mentor?lab=${stats.next.exercise.id}`}>
                  {stats.next.started ? "Resume" : "Start"} <ArrowRight size={15} />
                </Link>
                <Link className="quiet" href="/mentor">
                  <MessageSquareText size={15} /> Ask the mentor
                </Link>
              </div>
            </>
          ) : (
            <div className="empty">
              <CheckCircle2 size={22} />
              <p>All practice exercises are solved. Use the mentor to go further.</p>
              <Link className="quiet" href="/mentor">
                Open mentor
              </Link>
            </div>
          )}
        </section>

        <section className="card panel challenge">
          <h2>
            <CalendarCheck size={17} /> Daily challenge
          </h2>
          {stats.daily && (
            <>
              <p className="card-title">{stats.daily.exercise.title}</p>
              <p className="muted">
                {stats.daily.exercise.topic}
                {stats.daily.review ? " · Solved, try it again from memory" : ""}
              </p>
              <Link className="quiet" href={`/mentor?lab=${stats.daily.exercise.id}`}>
                Open challenge <ArrowRight size={15} />
              </Link>
            </>
          )}
        </section>

        <section className="card panel">
          <h2>
            <Target size={17} /> Progress
          </h2>
          <div className="prog-rings">
            <Ring
              value={stats.solvedCount}
              max={exercises.length}
              label={`${Math.round((stats.solvedCount / exercises.length) * 100)}%`}
              caption="Lab solved"
            />
            <Ring value={stats.passRate} max={100} label={`${stats.passRate}%`} caption={stats.passRate === null ? "No runs yet" : "Run pass rate"} />
            <Ring value={stats.bestStreak} max={7} label={`${stats.bestStreak}d`} caption="Best streak (of 7)" />
          </div>
        </section>

        <section className="card panel">
          <h2>
            <Grid3x3 size={17} /> Activity
          </h2>
          <Heatmap cells={stats.heat} />
        </section>

        <section className="card panel wide-card">
          <h2>
            <TrendingUp size={17} /> Weekly activity
          </h2>
          {weekTotal === 0 ? (
            <div className="empty">
              <p>No activity in the last 7 days. Lab runs and mentor questions are counted here.</p>
            </div>
          ) : (
            <>
              <div className="chart" role="img" aria-label="Activity in the last 7 days">
                {stats.week.map((d, i) => {
                  const total = d.attempts + d.chats;
                  return (
                    <div className="bar-col" key={d.key} title={`${d.attempts} lab runs, ${d.chats} questions`}>
                      <span className="bar-value">{total || ""}</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ animationDelay: `${i * 50}ms` }}>
                          <div className="bar chats" style={{ height: `${(d.chats / peak) * 100}%` }} />
                          <div className="bar runs" style={{ height: `${(d.attempts / peak) * 100}%` }} />
                        </div>
                      </div>
                      <span className="bar-label">{d.label}</span>
                    </div>
                  );
                })}
              </div>
              <p className="legend muted">
                <i className="dot runs" /> Lab runs <i className="dot chats" /> Mentor questions
              </p>
            </>
          )}
        </section>

        <section className="card panel">
          <h2>
            <Target size={17} /> Skills progress
          </h2>
          <p className="sub">JavaScript practice lab</p>
          <ul className="progress-list">
            {stats.topics.map((t) => (
              <li key={t.topic}>
                <span className="row between">
                  {t.topic}
                  <span className="muted">
                    {t.solved}/{t.total}
                  </span>
                </span>
                <span className="progress" aria-hidden="true">
                  <span style={{ width: `${(t.solved / t.total) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <p className="sub">Mentor questions by language</p>
          {stats.languages.length ? (
            <ul className="lang-list">
              {stats.languages.map((l) => (
                <li key={l.language} className="row between">
                  {l.language}
                  <span className="muted">{l.questions}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small-text">No mentor questions yet.</p>
          )}
        </section>

        <section className="card panel">
          <h2>
            <CheckCircle2 size={17} /> Recently solved
          </h2>
          {stats.recent.length ? (
            <ul className="recent">
              {stats.recent.map((s) => (
                <li key={s.exerciseId} className="row between">
                  <span className="row">
                    <span className="tick">
                      <Check size={13} />
                    </span>
                    {exerciseById.get(s.exerciseId)?.title ?? s.exerciseId}
                  </span>
                  <span className="muted">
                    {s.at ? new Date(s.at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Earlier"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty">
              <p>Solved exercises will be listed here.</p>
            </div>
          )}
        </section>

        <section className="card panel wide-card">
          <h2>
            <Award size={17} /> Achievements
          </h2>
          <ul className="badges">
            {stats.badges.map((b) => (
              <li key={b.id} className="badge" data-earned={b.earned}>
                <span className="badge-icon">{b.earned ? <Award size={17} /> : <Lock size={15} />}</span>
                <span>
                  <b>{b.title}</b>
                  <span>{b.earned ? "Earned" : b.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card panel wide-card">
          <h2>
            <AlertTriangle size={17} /> Weak topics and recommendations
          </h2>
          {stats.weak.length ? (
            <ul className="weak">
              {stats.weak.map((w) => (
                <li key={w.exerciseId}>
                  <div>
                    <strong>{w.topic}</strong>
                    <span className="muted">
                      {" "}
                      · {w.failures} failed {w.failures === 1 ? "run" : "runs"}
                    </span>
                    {w.lastMistake && <p className="muted mistake">Last issue: {w.lastMistake}</p>}
                  </div>
                  <Link className="quiet" href={`/mentor?lab=${w.exerciseId}`}>
                    Practice {w.topic.toLowerCase()} <ArrowRight size={15} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty">
              <p>No weak topics yet. Failed runs on unsolved exercises appear here with a suggestion.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
