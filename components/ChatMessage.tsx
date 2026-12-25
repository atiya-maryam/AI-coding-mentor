import { useState, useRef } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Copy, CodeXml, UserRound } from "lucide-react";
import type { ChatMessage as Message } from "@/lib/types";

function CodeBlock({ children }: { children?: React.ReactNode }) {
  const pre = useRef<HTMLPreElement>(null);
  const [state, setState] = useState("Copy");
  async function copy() {
    try {
      await navigator.clipboard.writeText(pre.current?.textContent ?? "");
      setState("Copied");
    } catch {
      setState("Select text to copy");
    }
    setTimeout(() => setState("Copy"), 2200);
  }
  return (
    <div className="block-code" dir="ltr">
      <button className="row" onClick={copy}>
        <Copy size={13} />
        {state}
      </button>
      <pre ref={pre}>{children}</pre>
    </div>
  );
}

export default function ChatMessage({ message }: { message: Message }) {
  const ai = message.role === "mentor";
  return (
    <article className={`message ${ai ? "from-ai" : ""}`}>
      <div className="avatar">{ai ? <CodeXml size={19} /> : <UserRound size={18} />}</div>
      <div>
        <strong>{ai ? "Mentor" : "You"}</strong>
        {message.role === "user" ? (
          <>
            <p className="whitespace-pre-wrap" dir="auto">
              {message.content}
            </p>
            {message.codeSnippet && (
              <CodeBlock>
                <code>{message.codeSnippet}</code>
              </CodeBlock>
            )}
          </>
        ) : (
          <div className="markdown" dir="auto">
            <Markdown
              remarkPlugins={[remarkGfm]}
              components={{
                pre: CodeBlock,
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
