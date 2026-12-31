"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, CheckCircle2, CircleDot, Circle, ListChecks, Target, TriangleAlert } from "lucide-react";
import { exercises } from "@/lib/exercises";
import type { Snapshot } from "@/lib/learning";
import { exerciseProgress, summarize } from "@/lib/stats";
import { useLearner } from "@/lib/use-learning";
import { useProfile } from "@/lib/profile";

const status = {
  solved: { label: "Solved", icon: CheckCircle2 },
  "in-progress": { label: "In progress", icon: CircleDot },
  "not-started": { label: "Not started", icon: Circle },
} as const;

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—";

export default function Progress() {
  const learner = useLearner();
  const { name } = useProfile();
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [now] = useState(() => new Date());

  useEffect(() => {
    if (!learner) return;
    let live = true;
    learner.store
      .load()
      .then((s) => live && setData(s))
      .catch(() => live && setError("Could not load your progress. Check your connection and refresh."));
    return () => {
      live = false;
    };
  }, [learner]);

  const view = useMemo(
    () => (data ? { stats: summarize(data, exercises, now), rows: exerciseProgress(data, exercises) } : null),
    [data, now],
  );
  if (error)
    return (
      <p className="notice" role="alert">
        {error}
      </p>
    );
  if (!view || !data)
    return (
      <div className="page" role="status" aria-busy="true" aria-label="Loading progress">
        <div className="skeleton block tall" />
        <div className="skeleton block taller" />
      </div>
    );

  const { stats, rows } = view;
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const mistakes = data.mistakes.slice(-8).reverse();

  return (
    <div className="page">
      <header className="page-head rise">
        <p className="eyebrow">Learning progress</p>
        <h1>{name ? `${name}’s progress` : "Your progress"}</h1>
        <p className="muted">Everything here comes from your lab runs and mentor questions.</p>
      </header>

      <section className="dash-stats" aria-label="Totals">
        {[
          ["Exercises solved", `${stats.solvedCount}/${exercises.length}`, "solved-total"],
          ["Lab runs", String(stats.attempts), "runs-total"],
          ["Run pass rate", stats.passRate === null ? "—" : `${stats.passRate}%`, "pass-rate"],
          ["Best streak", `${stats.bestStreak} ${stats.bestStreak === 1 ? "day" : "days"}`, "best-streak"],
        ].map(([label, value, id], i) => (
          <div key={id} className={`stat panel rise rise-${i + 1}`}>
            <div>
              <strong data-testid={id}>{value}</strong>
              <span className="muted">{label}</span>
            </div>
          </div>
        ))}
      </section>

      <section className="card panel" aria-labelledby="ex-title">
        <h2 id="ex-title">
          <ListChecks size={17} /> Practice exercises
        </h2>
        <div className="table-scroll">
          <table className="ex-table">
            <thead>
              <tr>
                <th>Exercise</th>
                <th>Runs</th>
                <th>Best run</th>
                <th>Status</th>
                <th>Last run</th>
                <th>
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const { label, icon: S } = status[r.status];
                return (
                  <tr key={r.exercise.id}>
                    <td>
                      <b>{r.exercise.title}</b>
                      <span className="muted">{r.exercise.topic}</span>
                    </td>
                    <td>{r.attempts}</td>
                    <td>
                      {r.attempts ? `${r.best}/${r.exercise.cases.length}` : "—"}
                    </td>
                    <td>
                      <span className="status-chip" data-status={r.status}>
                        <S size={13} /> {label}
                      </span>
                    </td>
                    <td>{day(r.lastAt)}</td>
                    <td>
                      <Link className="quiet" href={`/mentor?lab=${r.exercise.id}`}>
                        {r.status === "solved" ? "Review" : r.status === "in-progress" ? "Continue" : "Start"}{" "}
                        <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="dash-grid">
        <section className="card panel" aria-labelledby="topics-title">
          <h2 id="topics-title">
            <Target size={17} /> Topics
          </h2>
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

        <section className="card panel" aria-labelledby="mistakes-title">
          <h2 id="mistakes-title">
            <TriangleAlert size={17} /> Recent mistakes
          </h2>
          {mistakes.length ? (
            <ul className="mistake-list">
              {mistakes.map((m, i) => {
                const ex = byId.get(m.exerciseId);
                return (
                  <li key={`${m.at}-${i}`}>
                    <span className="row between">
                      <b>{ex?.title ?? m.exerciseId}</b>
                      <span className="muted">{day(m.at)}</span>
                    </span>
                    <code className="mistake">
                      {m.error ||
                        `${ex?.name ?? "fn"}(${m.input}) returned ${m.actual}, expected ${m.expected}`}
                    </code>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="empty">
              <BarChart3 size={20} />
              <p>No mistakes recorded. Failed lab runs appear here so you can see what to revisit.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
