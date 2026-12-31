"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  type ChatMessage,
  type LearnerProfile,
  type Session,
  sessionSchema,
} from "@/lib/types";
import { exercises, type Exercise, type RunReport } from "@/lib/exercises";
import { attemptFromReport } from "@/lib/attempts";
import { KEYS, TAB_SESSION, type ChatSummary } from "@/lib/learning";
import { useLearner } from "@/lib/use-learning";
import { setShell } from "@/lib/shell-store";
import LearnerSetup from "./LearnerSetup";

const ChatInterface = dynamic(() => import("./ChatInterface"));
const PracticeLab = dynamic(() => import("./PracticeLab"), {
  loading: () => (
    <div role="status" className="loading">
      Opening the practice lab…
    </div>
  ),
});

const SESSION = TAB_SESSION;
const PROGRESS = KEYS.completed;

export default function Workspace() {
  // Sidebar links change ?tab on this same route, so the workspace (and every draft) stays mounted.
  const params = useSearchParams();
  const router = useRouter();
  const tab: "mentor" | "practice" = params.get("tab") === "practice" || params.has("lab") ? "practice" : "mentor";
  const [labStart] = useState(() => {
    const lab = params.get("lab");
    return lab && exercises.some((e) => e.id === lab) ? lab : undefined;
  });
  const [chatToOpen] = useState(() => params.get("chat"));
  // Mount the lab the first time it is shown, then keep it mounted.
  const [labOpened, setLabOpened] = useState(tab === "practice");
  const [seenTab, setSeenTab] = useState(tab);
  if (seenTab !== tab) {
    setSeenTab(tab);
    if (tab === "practice") setLabOpened(true);
  }
  const [session, setSession] = useState<Session | null>(null);
  const [editing, setEditing] = useState(false);
  const [completed, setCompleted] = useState<string[]>([]);
  const [storageError, setStorageError] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [ready, setReady] = useState(false);
  const [defaults, setDefaults] = useState<Partial<LearnerProfile>>();
  const [history, setHistory] = useState<ChatSummary[] | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const learner = useLearner();
  const account = learner?.store.kind === "account";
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

  // Show the lab score next to Practice Lab in the sidebar.
  useEffect(() => {
    setShell({ solved: ready ? `${completed.length} / ${exercises.length} solved` : null });
  }, [completed, ready]);
  useEffect(() => () => setShell({ solved: null }), []);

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
        if (chatToOpen) {
          // Opened from Chat History.
          const saved = await store.openChat(chatToOpen);
          if (live && saved) {
            setSession(saved);
            sessionStorage.setItem(SESSION, JSON.stringify(saved));
          }
          router.replace("/mentor", { scroll: false });
        } else if (!sessionStorage.getItem(SESSION)) {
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
    router.push("/mentor?tab=practice", { scroll: false });
  }

  return (
    <div className="ws">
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
    </div>
  );
}
