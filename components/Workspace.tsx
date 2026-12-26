"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Braces, CodeXml, LayoutDashboard, MessageSquareText, Trophy } from "lucide-react";
import {
  type ChatMessage,
  type LearnerProfile,
  type Session,
  sessionSchema,
} from "@/lib/types";
import { exercises, type Exercise, type RunReport } from "@/lib/exercises";
import { attemptFromReport } from "@/lib/attempts";
import { KEYS, type ChatSummary } from "@/lib/learning";
import ThemeToggle from "./ThemeToggle";
import { useLearner } from "@/lib/use-learning";
import LearnerSetup from "./LearnerSetup";

const ChatInterface = dynamic(() => import("./ChatInterface"));
const PracticeLab = dynamic(() => import("./PracticeLab"), {
  loading: () => (
    <div role="status" className="loading">
      Opening the practice lab…
    </div>
  ),
});

const SESSION = "mentor.tab.v1";
const PROGRESS = KEYS.completed;

export default function Workspace() {
  const [tab, setTab] = useState<"mentor" | "practice">("mentor");
  const [session, setSession] = useState<Session | null>(null);
  const [editing, setEditing] = useState(false);
  const [completed, setCompleted] = useState<string[]>([]);
  const [storageError, setStorageError] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [ready, setReady] = useState(false);
  const [labOpened, setLabOpened] = useState(false);
  const [labStart, setLabStart] = useState<string>();
  const [defaults, setDefaults] = useState<Partial<LearnerProfile>>();
  const [history, setHistory] = useState<ChatSummary[] | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const learner = useLearner();
  const account = learner?.store.kind === "account";
  const header = useRef<HTMLElement>(null);
  const [aiReady, setAiReady] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { ai?: unknown } | null) => live && typeof s?.ai === "boolean" && setAiReady(s.ai))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  // The header wraps onto more rows on small screens. Publish its real height so the
  // chat panel sizes itself below it instead of sliding underneath.
  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--nav-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    // Do not use browser storage while rendering server HTML.
    const restore = () => {
      try {
        const parsed = sessionSchema.safeParse(JSON.parse(sessionStorage.getItem(SESSION) || "null"));
        if (parsed.success) setSession(parsed.data);
        const ids: unknown = JSON.parse(localStorage.getItem(PROGRESS) || "[]");
        if (Array.isArray(ids))
          setCompleted(exercises.map((e) => e.id).filter((id) => ids.includes(id)));
      } catch {
        setStorageError(true);
      }
      // Deep links from the dashboard: /?lab=<exercise id> or /?tab=mentor
      const params = new URLSearchParams(window.location.search);
      const lab = params.get("lab");
      const known = lab && exercises.some((e) => e.id === lab);
      if (known || params.get("tab") === "practice") {
        if (known && lab) setLabStart(lab);
        setLabOpened(true);
        setTab("practice");
      }
      setReady(true);
    };
    restore();
  }, []);

  // Signed-in learners: restore saved chat history and merge solved exercises.
  useEffect(() => {
    if (!learner || !ready) return;
    let live = true;
    const store = learner.store;
    void (async () => {
      try {
        const snapshot = await store.load();
        if (!live) return;
        const hasSettings = store.kind === "account" || localStorage.getItem(KEYS.settings) !== null;
        if (hasSettings) {
          const s = snapshot.settings;
          setDefaults({ language: s.language, skillLevel: s.skillLevel, explainIn: s.explainIn });
        }
        if (store.kind !== "account") return;
        const remote = new Set(snapshot.solved.map((s) => s.exerciseId));
        const local = exercises.map((e) => e.id).filter((id) => completed.includes(id));
        for (const id of local) if (!remote.has(id)) await store.markSolved(id, new Date().toISOString());
        setCompleted(exercises.map((e) => e.id).filter((id) => remote.has(id) || local.includes(id)));
        if (!sessionStorage.getItem(SESSION)) {
          const saved = await store.loadChat();
          if (live && saved) setSession(saved);
        }
        if (live) await refreshHistory(store);
      } catch {
        if (live && store.kind === "account") setSyncError(true);
      }
    })();
    return () => {
      live = false;
    };
    // Run once per learner after the local restore.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learner, ready]);

  function sync(task: Promise<void> | undefined) {
    task?.catch(() => setSyncError(true));
  }

  async function refreshHistory(store = learner?.store) {
    if (!store || store.kind !== "account") return;
    setHistory(await store.listChats());
    setChatId(store.currentChatId);
  }

  async function openChat(id: string) {
    const store = learner?.store;
    if (!store) return;
    try {
      const saved = await store.openChat(id);
      if (!saved) return;
      setSession(saved);
      sessionStorage.setItem(SESSION, JSON.stringify(saved));
      setChatId(store.currentChatId);
    } catch {
      setSyncError(true);
    }
  }

  function newChat() {
    const store = learner?.store;
    if (!store || !session) return;
    // Keeps the old conversation in history; the next message starts a new one.
    sync(store.newChat().then(() => refreshHistory(store)));
    save({ profile: session.profile, messages: [] });
    setEditing(true);
  }

  function save(value: Session | null, added?: ChatMessage[], replaced = false) {
    setSession(value);
    try {
      sessionStorage.removeItem(SESSION);
      if (value) sessionStorage.setItem(SESSION, JSON.stringify(value));
    } catch {
      setStorageError(true);
    }
    const store = learner?.store;
    if (!store || !value) return;
    if (added?.length) {
      if (!replaced) sync(store.recordChat({ language: value.profile.language, at: new Date().toISOString() }));
      sync(store.appendChat(value, added, replaced).then(() => refreshHistory(store)));
    } else if (!value.messages.length) {
      sync(store.clearChat());
    }
  }

  function start(profile: LearnerProfile) {
    const keep =
      session && profile.language === session.profile.language && profile.goal === session.profile.goal;
    if (
      !keep &&
      session?.messages.length &&
      !confirm("Start a new topic? This will clear your current chat.")
    )
      return;
    // Accounts keep the previous topic in history; guests start a fresh tab session.
    if (!keep && session?.messages.length) sync(learner?.store.newChat());
    save({ profile, messages: keep ? session.messages : [] });
    setEditing(false);
  }

  function record(id: string) {
    if (completed.includes(id)) return;
    const next = [...completed, id];
    setCompleted(next);
    try {
      localStorage.setItem(PROGRESS, JSON.stringify(next));
    } catch {
      setStorageError(true);
    }
    sync(learner?.store.markSolved(id, new Date().toISOString()));
  }

  function attempt(exercise: Exercise, report: RunReport) {
    const { attempt, mistake } = attemptFromReport(exercise, report, new Date());
    sync(learner?.store.recordAttempt(attempt, mistake));
  }

  function openLab() {
    setLabOpened(true);
    setTab("practice");
  }

  return (
    <>
      <header className="topbar" ref={header}>
        <div className="wrap nav">
          <Link className="brand" href="/" aria-label="AI Coding Mentor home">
            <span className="logomark">
              <CodeXml size={21} strokeWidth={2.4} />
            </span>
            <span className="brand-text">AI Coding Mentor</span>
          </Link>
          <nav aria-label="Workspace">
            <button aria-pressed={tab === "mentor"} onClick={() => setTab("mentor")}>
              <MessageSquareText size={17} /> Mentor
            </button>
            <button aria-pressed={tab === "practice"} onClick={openLab}>
              <Braces size={17} /> Practice lab
            </button>
          </nav>
          <div className="top-actions">
            <div className="score">
              <Trophy size={15} /> {completed.length} / {exercises.length} solved
            </div>
            <Link className="quiet" href="/dashboard" aria-label="Dashboard">
              <LayoutDashboard size={15} /> <span className="label">Dashboard</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="wrap">
        {storageError && (
          <p role="status" className="notice">
            Browser storage is unavailable. Changes may be lost on refresh.
          </p>
        )}
        {syncError && (
          <p role="status" className="notice">
            Some progress could not be saved to your account. It is still kept in this browser.
          </p>
        )}
        {!ready ? (
          <div className="loading" role="status">
            Opening your workspace…
          </div>
        ) : (
          <>
            <section hidden={tab !== "mentor"} aria-label="Mentor">
              {session && !editing ? (
                <ChatInterface
                  session={session}
                  onSave={save}
                  onEdit={() => setEditing(true)}
                  openLab={openLab}
                  historyNote={account ? "Saved to your account" : "Tab session"}
                  history={account ? (history ?? []) : null}
                  currentId={chatId}
                  onOpenChat={openChat}
                  onNewChat={account ? newChat : undefined}
                  aiReady={aiReady}
                />
              ) : (
                <LearnerSetup
                  initialProfile={session?.profile}
                  defaults={defaults}
                  onStart={start}
                  openLab={openLab}
                  onCancel={session ? () => setEditing(false) : undefined}
                />
              )}
            </section>
            {labOpened && (
              <section hidden={tab !== "practice"} aria-label="Practice lab">
                <PracticeLab
                  completed={completed}
                  onSolved={record}
                  onAttempt={attempt}
                  initialId={labStart}
                  preferUrdu={session?.profile.explainIn === "roman-urdu"}
                />
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
