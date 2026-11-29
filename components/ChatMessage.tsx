"use client";

import React, { useState } from "react";
import { ChatMessage as ChatMessageType } from "@/lib/types";
import { Bot, User, Copy, Check, Code2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface ChatMessageProps {
  message: ChatMessageType;
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const isMentor = message.role === "mentor";
  const [copied, setCopied] = useState(false);

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`flex items-start gap-3 sm:gap-4 my-4 ${
        isMentor ? "justify-start" : "justify-end"
      }`}
    >
      {/* Mentor Avatar */}
      {isMentor && (
        <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
          <Bot className="w-5 h-5" />
        </div>
      )}

      {/* Message Bubble */}
      <div
        className={`max-w-[88%] sm:max-w-[80%] rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 shadow-sm ${
          isMentor
            ? "bg-white border border-slate-200/90 text-slate-800"
            : "bg-emerald-600 text-white"
        }`}
      >
        {/* Role Header */}
        <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-black/5">
          <span className={`text-xs font-semibold ${isMentor ? "text-emerald-700" : "text-emerald-100"}`}>
            {isMentor ? "AI Coding Mentor" : "You (Learner)"}
          </span>
          <span className={`text-[10px] ${isMentor ? "text-slate-400" : "text-emerald-200"}`}>
            {new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>

        {/* User Code Snippet (if provided) */}
        {!isMentor && message.codeSnippet && (
          <div className="my-2 p-2.5 rounded-lg bg-emerald-800/60 border border-emerald-500/40 text-xs font-mono overflow-x-auto text-emerald-50">
            <div className="text-[10px] uppercase font-bold text-emerald-200 mb-1 flex items-center gap-1">
              <Code2 className="w-3 h-3" /> Attached Code Snippet:
            </div>
            <pre className="p-0 bg-transparent text-emerald-50 whitespace-pre-wrap">{message.codeSnippet}</pre>
          </div>
        )}

        {/* Content Body */}
        {isMentor ? (
          <div className="prose prose-slate max-w-none text-sm leading-relaxed text-slate-800 break-words">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ ...props }) => <h1 className="text-lg font-bold text-slate-900 mt-3 mb-1" {...props} />,
                h2: ({ ...props }) => <h2 className="text-base font-bold text-slate-900 mt-2.5 mb-1" {...props} />,
                h3: ({ ...props }) => <h3 className="text-sm font-bold text-emerald-800 mt-2 mb-1" {...props} />,
                p: ({ ...props }) => <p className="mb-2.5 last:mb-0" {...props} />,
                ul: ({ ...props }) => <ul className="list-disc pl-5 mb-2.5 space-y-1" {...props} />,
                ol: ({ ...props }) => <ol className="list-decimal pl-5 mb-2.5 space-y-1" {...props} />,
                code: ({ inline, className, children, ...props }: any) => {
                  const match = /language-(\w+)/.exec(className || "");
                  const codeString = String(children).replace(/\n$/, "");

                  if (!inline && match) {
                    return (
                      <div className="relative group my-3 rounded-xl overflow-hidden border border-slate-800 shadow-md">
                        <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 text-slate-400 text-xs font-mono border-b border-slate-800">
                          <span>{match[1]}</span>
                          <button
                            onClick={() => copyCode(codeString)}
                            className="inline-flex items-center gap-1 hover:text-white transition-colors"
                            title="Copy code"
                          >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            <span className="text-[10px]">{copied ? "Copied" : "Copy"}</span>
                          </button>
                        </div>
                        <pre className="p-3 bg-slate-950 text-slate-100 text-xs overflow-x-auto">
                          <code>{children}</code>
                        </pre>
                      </div>
                    );
                  }

                  return (
                    <code className="bg-slate-100 text-emerald-800 px-1.5 py-0.5 rounded text-xs font-mono font-semibold" {...props}>
                      {children}
                    </code>
                  );
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        ) : (
          <div className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</div>
        )}
      </div>

      {/* User Avatar */}
      {!isMentor && (
        <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-slate-800 text-white flex items-center justify-center shadow-md">
          <User className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
