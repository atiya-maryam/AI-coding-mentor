import { isValidElement, useEffect, useMemo, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy, CodeXml, UserRound } from "lucide-react";
import type { ChatMessage as Message } from "@/lib/types";
import { highlight } from "@/lib/highlight";

function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

export function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [state, setState] = useState<"idle" | "done" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // highlight.js escapes the source, so the HTML is safe to inject.
  const html = useMemo(() => highlight(code, language), [code, language]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setState("done");
    } catch {
      setState("fail");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  }
  return (
    <div className="block-code" dir="ltr">
      <div className="block-head">
        <span>{language || "code"}</span>
        <button className="copy" onClick={copy} data-state={state} aria-live="polite">
          {state === "done" ? <Check size={13} /> : <Copy size={13} />}
          {state === "done" ? "Copied" : state === "fail" ? "Select text to copy" : "Copy"}
        </button>
      </div>
      <pre className="hljs">
        {html ? <code dangerouslySetInnerHTML={{ __html: html }} /> : <code>{code}</code>}
      </pre>
    </div>
  );
}

function MarkdownPre({ children }: { children?: React.ReactNode }) {
  const child = Array.isArray(children) ? children[0] : children;
  const className = isValidElement<{ className?: string }>(child) ? (child.props.className ?? "") : "";
  const language = /language-([\w+#/-]+)/.exec(className)?.[1];
  return <CodeBlock code={textOf(children).replace(/\n$/, "")} language={language} />;
}

export default function ChatMessage({ message, language }: { message: Message; language?: string }) {
  const ai = message.role === "mentor";
  return (
    <article className={`message ${ai ? "from-ai" : ""}`}>
      <div className="avatar">{ai ? <CodeXml size={17} /> : <UserRound size={16} />}</div>
      <div>
        <strong>{ai ? "Mentor" : "You"}</strong>
        {message.role === "user" ? (
          <div className="bubble">
            <p className="whitespace-pre-wrap" dir="auto">
              {message.content}
            </p>
            {message.codeSnippet && <CodeBlock code={message.codeSnippet} language={language} />}
          </div>
        ) : (
          <div className="markdown" dir="auto">
            <Markdown
              remarkPlugins={[remarkGfm]}
              components={{
                pre: MarkdownPre,
                img: () => null,
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                ),
              }}
            >
              {message.content}
            </Markdown>
          </div>
        )}
      </div>
    </article>
  );
}
