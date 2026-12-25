"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCheck,
  Code2,
  Lightbulb,
  LoaderCircle,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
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
import ChatMessage from "./ChatMessage";
import { askMentor, StoppedError } from "@/lib/ask-mentor";

type Props = {
  session: Session;
  onEdit: () => void;
  /** `added` lists new messages; `replaced` means they replace the last pair (regenerate). */
  onSave: (session: Session | null, added?: Message[], replaced?: boolean) => void;
  openLab: () => void;
  historyNote?: string;
};
type Live = { question: Message; reply: string; replacing: boolean };

const titles = {
  concept: "Learn a concept",
  project: "Build a project",
  debug: "Debug code",
  interview: "Interview prep",
};

export default function ChatInterface({ session, onEdit, onSave, openLab, historyNote = "Tab session" }: Props) {
  const { messages, profile } = session;
  const { language, goal, customGoal } = profile;
  const topic = customGoal || "functions";
  const ideas = {
    concept: [`Explain ${topic} with an example.`, "Quiz me on what I just learned."],
    debug: ["How do I trace a bug step by step?", "What edge cases should I test?"],
    interview: [
      `Give me a ${profile.skillLevel} interview problem.`,
      "Help me explain time complexity.",
    ],
    project: [
      `Plan a small ${language} project${customGoal ? " about " + topic : ""}.`,
      "How do I structure the files?",
    ],
  };
  const [input, setInput] = useState("");
  const [code, setCode] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [live, setLive] = useState<Live | null>(null);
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
    } catch (err) {
      if (err instanceof StoppedError) {
        // Keep whatever arrived so the learner does not lose a useful partial answer.
        if (err.partial.trim()) commit(err.partial.trimEnd() + "\n\n*(Reply stopped early.)*");
        else if (!regenerate) setInput(text);
        if (err.reason) setError(err.reason);
      } else {
        if (!regenerate) setInput(text);
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Try again later.");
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
  return (
    <div className="panel chat">
      <div className="chat-head row between">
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
        <div className="row">
          <button className="quiet" disabled={pending} onClick={onEdit}>
            <SlidersHorizontal size={16} /> Edit
          </button>
          <button className="quiet" disabled={pending} onClick={clear} aria-label="Clear conversation">
            <Trash2 size={17} />
          </button>
        </div>
      </div>
      <div className="chat-body" role="log" aria-label="Conversation">
        {!messages.length && (
          <div className="welcome">
            <ChatMessage
              message={{
                role: "mentor",
                content:
                  profile.explainIn === "roman-urdu"
                    ? "Assalam-o-Alaikum! Apna sawal likho ya code paste karo. Hum pehle hint se shuru karenge."
                    : profile.explainIn === "urdu"
                      ? "اپنا سوال لکھیں یا کوڈ شامل کریں۔ ہم ایک اشارے سے شروع کریں گے۔"
                      : "What would you like to work on? Share a question or paste a snippet. We’ll start with a hint.",
              }}
            />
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
          <ChatMessage key={i} message={message} />
        ))}
        {live && !live.replacing && <ChatMessage message={live.question} />}
        {live?.reply && (
          <div aria-busy="true" className="streaming">
            <ChatMessage message={{ role: "mentor", content: live.reply }} />
          </div>
        )}
        {pending && !live?.reply && (
          <div className="row busy" role="status">
            <LoaderCircle size={17} className="animate-spin" /> Thinking…
          </div>
        )}
        <div ref={end} />
      </div>
      <div className="composer">
        {error && (
          <div role="alert" className="notice">
            {error}{" "}
            <button className="link" onClick={openLab}>
              Open practice lab
            </button>
          </div>
        )}
        {!!messages.length && !pending && !hasDraft && (
          <div className="row actions">
            <button className="quiet" onClick={() => send("hint", hint)}>
              <Lightbulb size={16} /> Give me a hint
            </button>
            <button className="quiet" onClick={() => send("solution", solution)}>
              <CheckCheck size={16} /> Show solution
            </button>
            <button className="quiet" onClick={regenerate} aria-label="Regenerate last reply">
              <RefreshCw size={15} /> Regenerate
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
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <div className="row between">
            <button
              className="quiet"
              aria-expanded={expanded}
              disabled={pending}
              onClick={() => setExpanded(!expanded)}
            >
              <Code2 size={16} />
              {expanded ? "Hide code" : code ? "Code attached" : "Paste code"}
            </button>
            {pending ? (
              <button className="quiet" onClick={() => active.current?.abort()} aria-label="Stop response">
                <Square size={13} fill="currentColor" /> Stop
              </button>
            ) : (
              <button className="primary" disabled={!hasDraft} onClick={() => send()}>
                <Send size={16} /> Send
              </button>
            )}
          </div>
        </div>
        <p className="fine">
          Messages and code go to Gemini when you send. Leave out secrets and personal data.
        </p>
      </div>
    </div>
  );
}
