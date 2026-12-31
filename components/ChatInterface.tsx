"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  CheckCheck,
  CircleAlert,
  Code2,
  Info,
  History,
  Lightbulb,
  MessageSquarePlus,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  makeRequest,
  MAX_CODE,
  MAX_QUESTION,
  MAX_REPLY,
  type ChatMessage as Message,
  type Session,
  type Mode,
} from "@/lib/types";
import type { ChatSummary } from "@/lib/learning";
import { setMood } from "@/lib/mascot";
import ChatMessage from "./ChatMessage";
import { askMentor, StoppedError } from "@/lib/ask-mentor";

const Mascot = dynamic(() => import("./Mascot"), { ssr: false, loading: () => <div style={{ width: 56 }} /> });

type Props = {
  session: Session;
  onEdit: () => void;
  /** `added` lists new messages; `replaced` means they replace the last pair (regenerate). */
  onSave: (session: Session | null, added?: Message[], replaced?: boolean) => void;
  openLab: () => void;
  historyNote?: string;
  /** Saved conversations for signed-in learners; null for guests. */
  history?: ChatSummary[] | null;
  currentId?: string | null;
  onOpenChat?: (id: string) => void;
  onNewChat?: () => void;
  /** Whether the server has an AI key. null while unknown. */
  aiReady?: boolean | null;
};
type Live = { question: Message; reply: string; replacing: boolean };

const titles = {
  concept: "Learn a concept",
  project: "Build a project",
  debug: "Debug code",
  interview: "Interview prep",
};

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function ChatInterface({
  session,
  onEdit,
  onSave,
  openLab,
  historyNote = "Tab session",
  history = null,
  currentId = null,
  onOpenChat,
  onNewChat,
  aiReady = null,
}: Props) {
  const { messages, profile } = session;
  const { language, goal, customGoal } = profile;
  const topic = customGoal || "functions";
  const an = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");
  const ideas = {
    concept: [`Explain ${topic} with a simple example.`, "Quiz me on what I have just learned."],
    debug: ["How do I trace a bug step by step?", "Which edge cases should I test?"],
    interview: [
      `Give me ${an(profile.skillLevel)} ${profile.skillLevel}-level interview problem.`,
      "Help me explain time complexity.",
    ],
    project: [
      `Help me plan a small ${language} project${customGoal ? ` about ${topic}` : ""}.`,
      "How should I structure the files?",
    ],
  };
  const [input, setInput] = useState("");
  const [code, setCode] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [live, setLive] = useState<Live | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const lastMode = useRef<Mode>("coach");
  const active = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const hasDraft = Boolean(input.trim() || code.trim());

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, pending, live?.reply]);
  useEffect(
    () => () => {
      active.current?.abort();
      setMood("idle", 0);
    },
    [],
  );

  async function send(mode: Mode = "coach", text = input, regenerate = false) {
    const base = regenerate ? messages.slice(0, -2) : messages;
    const last = messages.at(-2);
    const snippet = regenerate ? (last?.role === "user" ? (last.codeSnippet ?? "") : "") : code;
    if (active.current || (!text.trim() && !snippet.trim())) return;
    const controller = new AbortController();
    active.current = controller;
    const request = makeRequest({ profile, messages: base }, text, snippet, mode);
    const question = request.messages[request.messages.length - 1];
    // The question moves into the conversation while the reply streams; restored on failure.
    if (!regenerate) setInput("");
    setLive({ question, reply: "", replacing: regenerate });
    setPending(true);
    setError("");
    setMood("thinking");
    const commit = (reply: string) => {
      const answer: Message = { role: "mentor", content: reply.slice(0, MAX_REPLY) };
      onSave({ profile, messages: [...base.slice(-58), question, answer] }, [question, answer], regenerate);
      lastMode.current = mode;
      if (!regenerate) {
        setInput("");
        setCode("");
        setExpanded(false);
      }
    };
    try {
      const reply = await askMentor(request, controller.signal, (partial) =>
        setLive((prev) => prev && { ...prev, reply: partial }),
      );
      commit(reply);
      setMood(mode === "solution" ? "celebrate" : "idle", mode === "solution" ? 2200 : 0);
    } catch (err) {
      if (err instanceof StoppedError) {
        // Keep whatever arrived so the learner does not lose a useful partial answer.
        if (err.partial.trim()) commit(err.partial.trimEnd() + "\n\n*(Reply stopped early.)*");
        else if (!regenerate) setInput(text);
        if (err.reason) setError(err.reason);
        setMood(err.reason ? "curious" : "idle");
      } else {
        if (!regenerate) setInput(text);
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Try again later.");
          setMood("curious");
        } else setMood("idle", 0);
      }
    } finally {
      active.current = null;
      setLive(null);
      setPending(false);
    }
  }

  function regenerate() {
    const last = messages.at(-2);
    if (last?.role !== "user") return;
    void send(lastMode.current, last.content, true);
  }

  function clear() {
    if (!confirm("Clear this conversation and its draft from this tab?")) return;
    onSave({ profile, messages: [] });
    setInput("");
    setCode("");
    setExpanded(false);
    setError("");
  }

  const hint = "Give me one more hint without revealing the answer.";
  const solution = "Show me the solution and explain why it works.";
  const greeting =
    profile.explainIn === "roman-urdu"
      ? "Assalam-o-Alaikum! Apna sawal likho ya code paste karo. Hum pehle hint se shuru karenge."
      : profile.explainIn === "urdu"
        ? "اپنا سوال لکھیں یا کوڈ شامل کریں۔ ہم ایک اشارے سے شروع کریں گے۔"
        : "What would you like to work on? Share a question or paste a snippet. We’ll start with a hint.";

  return (
    <div className="chat-layout">
      <aside className="panel history" aria-label="Conversation history" data-open={showHistory}>
        <div className="history-head">
          <h2>Conversations</h2>
          <div className="row">
            <button
              className="icon-button"
              aria-label="New conversation"
              title="New conversation"
              disabled={pending}
              onClick={() => {
                setShowHistory(false);
                (onNewChat ?? onEdit)();
              }}
            >
              <MessageSquarePlus size={16} />
            </button>
            <button className="icon-button history-toggle" aria-label="Close history" onClick={() => setShowHistory(false)}>
              <X size={16} />
            </button>
          </div>
        </div>
        <ul>
          {history === null || !history.some((h) => h.id === currentId) ? (
            <li>
              <button className="history-item" aria-current="true" onClick={() => setShowHistory(false)}>
                <strong>
                  {language} · {titles[goal]}
                </strong>
                <span>
                  {messages.length
                    ? `${messages.length / 2} ${messages.length === 2 ? "question" : "questions"}`
                    : "New conversation"}
                </span>
              </button>
            </li>
          ) : null}
          {history?.map((h) => (
            <li key={h.id}>
              <button
                className="history-item"
                aria-current={h.id === currentId}
                disabled={pending}
                onClick={() => {
                  setShowHistory(false);
                  if (h.id !== currentId) onOpenChat?.(h.id);
                }}
              >
                <strong>
                  {h.topic || `${h.language} · ${titles[h.goal as keyof typeof titles] ?? h.goal}`}
                </strong>
                <span>
                  {h.topic ? `${h.language} · ` : ""}
                  {ago(h.updatedAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {history === null && (
          <p className="fine">Guest chats stay in this tab. Sign in to keep a history of past conversations.</p>
        )}
      </aside>

      <div className="panel chat">
        <div className="chat-head">
          <div className="chat-title">
            <Mascot size={56} track={false} />
            <div>
              <h2>
                {language} <span className="muted">/</span> {titles[goal]}
              </h2>
              <p className="muted">
                <span className="capitalize">
                  {profile.skillLevel} · {profile.explainIn.replace("-", " ")}
                </span>{" "}
                · {historyNote}
              </p>
            </div>
          </div>
          <div className="row">
            <button
              className="icon-button history-toggle"
              aria-label="Show conversation history"
              aria-expanded={showHistory}
              onClick={() => setShowHistory(!showHistory)}
            >
              <History size={16} />
            </button>
            <button className="quiet" disabled={pending} onClick={onEdit}>
              <SlidersHorizontal size={15} /> Edit
            </button>
            <button className="icon-button" disabled={pending} onClick={clear} aria-label="Clear conversation">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
        <div className="chat-body" role="log" aria-label="Conversation">
          {!messages.length && !live && (
            <div className="welcome">
              <div className="welcome-pip">
                <div className="pip-bubble" dir="auto">
                  <b>Pip</b>
                  <p>{greeting}</p>
                </div>
              </div>
              <p className="sub prompts-label">Try one of these</p>
              <div className="prompts">
                {ideas[goal].map((idea) => (
                  <button
                    className="quiet"
                    key={idea}
                    disabled={pending || hasDraft}
                    onClick={() => send("coach", idea)}
                  >
                    {idea}
                    <ArrowRight size={15} />
                  </button>
                ))}
              </div>
            </div>
          )}
          {(live?.replacing ? messages.slice(0, -1) : messages).map((message, i) => (
            <ChatMessage key={i} message={message} language={language} />
          ))}
          {live && !live.replacing && <ChatMessage message={live.question} language={language} />}
          {live?.reply && (
            <div aria-busy="true" className="streaming">
              <ChatMessage message={{ role: "mentor", content: live.reply }} language={language} />
            </div>
          )}
          {pending && !live?.reply && (
            <div className="thinking" role="status">
              <span className="pulse-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              Thinking…
            </div>
          )}
          <div ref={end} />
        </div>
        <div className="composer">
          {error ? (
            <div role="alert" className="note warn">
              <CircleAlert size={16} />
              <span className="note-body">{error}</span>
              <button className="link" onClick={openLab}>
                Open practice lab
              </button>
            </div>
          ) : (
            aiReady === false && (
              <div role="status" className="note">
                <Info size={16} />
                <span className="note-body">
                  <b>AI replies are off.</b> Add a Gemini API key to enable them. The practice lab works now.
                </span>
                <button className="link" onClick={openLab}>
                  Go to the lab
                </button>
              </div>
            )
          )}
          {!!messages.length && !pending && !hasDraft && (
            <div className="actions">
              <button className="quiet chip hint-chip" onClick={() => send("hint", hint)}>
                <Lightbulb size={15} /> Give me a hint
              </button>
              <button className="quiet chip sol-chip" onClick={() => send("solution", solution)}>
                <CheckCheck size={15} /> Show solution
              </button>
              <button className="quiet chip" onClick={regenerate} aria-label="Regenerate last reply">
                <RefreshCw size={14} /> Regenerate
              </button>
            </div>
          )}
          <div className="entry">
            {expanded && (
              <textarea
                aria-label="Code snippet"
                className="snippet"
                spellCheck={false}
                maxLength={MAX_CODE}
                rows={5}
                value={code}
                disabled={pending}
                placeholder={`Paste your ${language} code`}
                onChange={(e) => setCode(e.target.value)}
              />
            )}
            <textarea
              value={input}
              maxLength={MAX_QUESTION}
              disabled={pending}
              rows={2}
              aria-label="Question"
              placeholder="Ask your mentor…"
              dir="auto"
              onChange={(e) => {
                setInput(e.target.value);
                setMood("typing", 900);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send();
                }
              }}
            />
            <div className="row between">
              <button className="ghost" aria-expanded={expanded} disabled={pending} onClick={() => setExpanded(!expanded)}>
                <Code2 size={16} />
                {expanded ? "Hide code" : code ? "Code attached" : "Paste code"}
              </button>
              {pending ? (
                <button className="quiet" onClick={() => active.current?.abort()} aria-label="Stop response">
                  <Square size={12} fill="currentColor" /> Stop
                </button>
              ) : (
                <button className="primary" disabled={!hasDraft} onClick={() => send()}>
                  <Send size={15} /> Send
                </button>
              )}
            </div>
          </div>
          <p className="fine">
            <kbd>Enter</kbd> to send · <kbd>Shift</kbd>+<kbd>Enter</kbd> for a new line · Messages go to Gemini when
            you send. Leave out secrets.
          </p>
        </div>
      </div>
    </div>
  );
}
