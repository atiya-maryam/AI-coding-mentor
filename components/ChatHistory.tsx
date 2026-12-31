"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageSquarePlus, MessageSquareText } from "lucide-react";
import { goalTitles, TAB_SESSION, type ChatSummary } from "@/lib/learning";
import { sessionSchema, type Session } from "@/lib/types";
import { useLearner } from "@/lib/use-learning";
import { supabaseConfig } from "@/lib/supabase/config";

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function ChatHistory() {
  const learner = useLearner();
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [guest, setGuest] = useState<Session | null | undefined>(undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!learner) return;
    let live = true;
    if (learner.store.kind === "account") {
      learner.store
        .listChats()
        .then((list) => live && setChats(list))
        .catch(() => live && setError("Could not load your conversations. Check your connection and refresh."));
    } else {
      // Guests: the current conversation lives in this tab's session storage.
      void Promise.resolve().then(() => {
        if (!live) return;
        try {
          const parsed = sessionSchema.safeParse(JSON.parse(sessionStorage.getItem(TAB_SESSION) || "null"));
          setGuest(parsed.success && parsed.data.messages.length ? parsed.data : null);
        } catch {
          setGuest(null);
        }
      });
    }
    return () => {
      live = false;
    };
  }, [learner]);

  const account = learner?.store.kind === "account";
  const loading = !learner || (account ? chats === null && !error : guest === undefined);

  return (
    <div className="page">
      <header className="page-head rise">
        <p className="eyebrow">Chat history</p>
        <h1>Your conversations</h1>
        <p className="muted">
          {account
            ? "Every conversation is saved to your account. Open one to pick up where you left off."
            : "Your current conversation is kept in this browser tab."}
        </p>
      </header>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <div className="skeleton block taller" role="status" aria-label="Loading conversations" />
      ) : account ? (
        chats?.length ? (
          <ul className="chat-list">
            {chats.map((c) => (
              <li key={c.id}>
                <Link className="chat-row panel" href={`/mentor?chat=${c.id}`}>
                  <span className="chat-icon">
                    <MessageSquareText size={18} />
                  </span>
                  <span className="chat-text">
                    <b>{c.topic || `${c.language} · ${goalTitles[c.goal] ?? c.goal}`}</b>
                    <span className="muted">
                      {c.topic ? `${c.language} · ` : ""}
                      {ago(c.updatedAt)}
                    </span>
                  </span>
                  <ArrowRight size={16} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty />
        )
      ) : guest ? (
        <section className="card panel" aria-label="Current conversation">
          <div className="row between wrap-row">
            <div>
              <h2>
                <MessageSquareText size={17} /> {guest.profile.language} · {goalTitles[guest.profile.goal]}
              </h2>
              <p className="muted small-text">
                {guest.messages.length / 2} {guest.messages.length === 2 ? "question" : "questions"} in this tab
              </p>
            </div>
            <Link className="primary" href="/mentor">
              Continue conversation <ArrowRight size={15} />
            </Link>
          </div>
          <ol className="question-list">
            {guest.messages
              .filter((m) => m.role === "user")
              .slice(-6)
              .map((m, i) => (
                <li key={i} dir="auto">
                  {m.content.length > 140 ? `${m.content.slice(0, 139)}…` : m.content}
                </li>
              ))}
          </ol>
          {supabaseConfig() && (
            <p className="muted small-text">
              <Link className="link" href="/signup">
                Create an account
              </Link>{" "}
              to keep every conversation across devices.
            </p>
          )}
        </section>
      ) : (
        <Empty />
      )}
    </div>
  );
}

function Empty() {
  return (
    <div className="empty empty-lg">
      <MessageSquarePlus size={22} />
      <p>No conversations yet. Ask Pip a question and it will show up here.</p>
      <Link className="primary" href="/mentor">
        Ask the mentor
      </Link>
    </div>
  );
}
