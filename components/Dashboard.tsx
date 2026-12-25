"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Flame,
  MessageSquareText,
  Play,
  Target,
  TrendingUp,
} from "lucide-react";
import { exercises } from "@/lib/exercises";
import type { Snapshot } from "@/lib/learning";
import { summarize } from "@/lib/stats";
import { useLearner } from "@/lib/use-learning";
import { applyTheme, storedTheme } from "@/lib/theme";

function greeting(now: Date) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function Skeleton() {
  return (
    <div className="dash" aria-busy="true" role="status" aria-label="Loading dashboard">
      <div className="skeleton block tall" />
      <div className="dash-stats">
        {[0, 1, 2].map((i) => (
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

  const name = data.settings.displayName || (learner.email ? learner.email.split("@")[0] : "");
  const guest = learner.store.kind === "guest";
  const weekTotal = stats.week.reduce((sum, d) => sum + d.attempts + d.chats, 0);
  const peak = Math.max(1, ...stats.week.map((d) => d.attempts + d.chats));
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));

  return (
    <div className="dash">
      <section className="welcome-card">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>
            {greeting(now)}
            {name ? `, ${name}` : ""}
          </h1>
          <p className="muted">
            {stats.hasActivity
              ? `You have solved ${stats.solvedCount} of ${exercises.length} practice exercises.`
              : "Pick a challenge or ask the mentor a question. Your progress will appear here."}
          </p>
        </div>
        {guest && (
          <p className="guest-note">
            Guest mode keeps progress in this browser.{" "}
            <Link className="link" href="/signup">
              Create an account
            </Link>{" "}
            to sync it.
          </p>
        )}
      </section>

      <section className="dash-stats" aria-label="Summary">
        <div className="stat panel">
          <Flame size={20} className="stat-icon flame" />
          <div>
            <strong data-testid="streak">{stats.streak}</strong>
            <span className="muted">day streak</span>
          </div>
        </div>
        <div className="stat panel">
          <CheckCircle2 size={20} className="stat-icon ok" />
          <div>
            <strong data-testid="solved">
              {stats.solvedCount}/{exercises.length}
            </strong>
            <span className="muted">exercises solved</span>
          </div>
        </div>
        <div className="stat panel">
          <TrendingUp size={20} className="stat-icon" />
          <div>
            <strong data-testid="week-total">{weekTotal}</strong>
            <span className="muted">activities this week</span>
          </div>
        </div>
      </section>

      <div className="dash-grid">
        <section className="card panel">
          <h2>
            <Play size={18} /> Continue learning
          </h2>
          {stats.next ? (
            <>
              <p className="card-title">{stats.next.exercise.title}</p>
              <p className="muted">
                {stats.next.exercise.topic} · {stats.next.started ? "In progress" : "Not started"}
              </p>
              <div className="row wrap-row">
                <Link className="primary" href={`/?lab=${stats.next.exercise.id}`}>
                  {stats.next.started ? "Resume" : "Start"} <ArrowRight size={15} />
                </Link>
                <Link className="quiet" href="/?tab=mentor">
                  <MessageSquareText size={15} /> Ask the mentor
                </Link>
              </div>
            </>
          ) : (
            <div className="empty">
              <CheckCircle2 size={22} />
              <p>All practice exercises are solved. Use the mentor to go further.</p>
              <Link className="quiet" href="/?tab=mentor">
                Open mentor
              </Link>
            </div>
          )}
        </section>

        <section className="card panel">
          <h2>
            <CalendarCheck size={18} /> Daily challenge
          </h2>
          {stats.daily && (
            <>
              <p className="card-title">{stats.daily.exercise.title}</p>
              <p className="muted">
                {stats.daily.exercise.topic}
                {stats.daily.review ? " · Solved, try it again from memory" : ""}
              </p>
              <Link className="quiet" href={`/?lab=${stats.daily.exercise.id}`}>
                Open challenge <ArrowRight size={15} />
              </Link>
            </>
          )}
        </section>

        <section className="card panel wide-card">
          <h2>
            <TrendingUp size={18} /> Weekly activity
          </h2>
          {weekTotal === 0 ? (
            <div className="empty">
              <p>No activity in the last 7 days. Lab runs and mentor questions are counted here.</p>
            </div>
          ) : (
            <>
              <div className="chart" role="img" aria-label="Activity in the last 7 days">
                {stats.week.map((d) => {
                  const total = d.attempts + d.chats;
                  return (
                    <div className="bar-col" key={d.key} title={`${d.attempts} lab runs, ${d.chats} questions`}>
                      <span className="bar-value">{total || ""}</span>
                      <div className="bar-track">
                        <div className="bar chats" style={{ height: `${(d.chats / peak) * 100}%` }} />
                        <div className="bar runs" style={{ height: `${(d.attempts / peak) * 100}%` }} />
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
            <Target size={18} /> Skills progress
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
            <CheckCircle2 size={18} /> Recently solved
          </h2>
          {stats.recent.length ? (
            <ul className="recent">
              {stats.recent.map((s) => (
                <li key={s.exerciseId} className="row between">
                  <span>{exerciseById.get(s.exerciseId)?.title ?? s.exerciseId}</span>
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
            <AlertTriangle size={18} /> Weak topics and recommendations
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
                  <Link className="quiet" href={`/?lab=${w.exerciseId}`}>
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
