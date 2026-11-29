"use client";

import React, { useState, useRef, useEffect } from "react";
import { LearnerProfile, ChatMessage as ChatMessageType } from "@/lib/types";
import ChatMessage from "./ChatMessage";
import {
  Send,
  Code2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  AlertCircle,
  HelpCircle,
  Loader2,
  Trash2,
} from "lucide-react";

interface ChatInterfaceProps {
  profile: LearnerProfile;
  onResetProfile: () => void;
}

export default function ChatInterface({ profile, onResetProfile }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [input, setInput] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Initial welcome message from mentor
  useEffect(() => {
    const welcomeText = `👋 **Assalam-o-Alaikum & Welcome!**

I am your **AI Coding Mentor**. I see you're ready to explore **${profile.language}** at a **${profile.skillLevel}** level with a focus on **${profile.goal === "concept" ? "learning concepts" : profile.goal === "debug" ? "debugging code" : profile.goal === "project" ? "building a project" : "interview prep"}**!

Remember: *There are no silly questions in programming.* I'm here to explain concepts step-by-step with real-world analogies, give hints, and celebrate your progress.

Feel free to ask a question or click **"Paste Code"** below to share code you'd like to inspect together!`;

    setMessages([
      {
        id: "welcome-msg",
        role: "mentor",
        content: welcomeText,
        createdAt: Date.now(),
      },
    ]);
  }, [profile]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const quickPrompts = getSuggestedPrompts(profile);

  const handleSend = async (customText?: string) => {
    const textToSend = customText !== undefined ? customText : input;
    if (!textToSend.trim() && !codeSnippet.trim()) return;

    const userMessage: ChatMessageType = {
      id: "usr-" + Date.now(),
      role: "user",
      content: textToSend.trim() || "Can you please review the attached code?",
      codeSnippet: codeSnippet.trim() || undefined,
      createdAt: Date.now(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setCodeSnippet("");
    setShowCodeInput(false);
    setIsLoading(true);
    setApiError(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages,
          profile,
          codeSnippet: userMessage.codeSnippet,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          setApiError(
            "⚠️ GEMINI_API_KEY is not set in `.env.local`. Create `.env.local` with `GEMINI_API_KEY=your_key` and restart the server to chat with live AI."
          );
        } else {
          setApiError(data?.error || data?.details || "Failed to get mentor response.");
        }
        return;
      }

      const mentorMessage: ChatMessageType = {
        id: "mnt-" + Date.now(),
        role: "mentor",
        content: data.reply,
        createdAt: Date.now(),
      };

      setMessages((prev) => [...prev, mentorMessage]);
    } catch (err: any) {
      console.error(err);
      setApiError("Network or server error. Please verify your connection.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    if (confirm("Are you sure you want to clear this conversation?")) {
      setMessages([]);
      setApiError(null);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-2rem)] max-w-5xl mx-auto my-4 w-full bg-slate-50 border border-slate-200/90 rounded-2xl shadow-xl overflow-hidden">
      {/* Top Navigation Bar */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
            🤖
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-slate-900 text-base">AI Coding Mentor</h2>
              <span className="flex items-center gap-1 text-[11px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Active
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                {profile.language}
              </span>
              <span>•</span>
              <span className="capitalize">{profile.skillLevel}</span>
              <span>•</span>
              <span className="text-emerald-700 font-medium capitalize">
                {profile.goal}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={clearChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            title="Clear Chat History"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
          <button
            onClick={onResetProfile}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Change Profile</span>
          </button>
        </div>
      </div>

      {/* API Warning Notice if any */}
      {apiError && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>{apiError}</span>
          </div>
          <button
            onClick={() => setApiError(null)}
            className="text-amber-700 hover:text-amber-950 font-bold ml-auto"
          >
            ×
          </button>
        </div>
      )}

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} />
        ))}

        {isLoading && (
          <div className="flex items-center gap-3 text-slate-500 text-sm py-2 px-3 bg-white rounded-xl border border-slate-200/80 w-fit animate-pulse shadow-sm">
            <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
            <span>Mentor is thinking and preparing guidance...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Prompts */}
      {messages.length <= 2 && (
        <div className="px-4 py-2 bg-slate-100/70 border-t border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-emerald-600" />
            Suggested questions to get started:
          </div>
          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((prompt, i) => (
              <button
                key={i}
                onClick={() => handleSend(prompt)}
                disabled={isLoading}
                className="text-xs bg-white border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 rounded-full px-3 py-1 transition-all text-left"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Area */}
      <div className="p-3 sm:p-4 bg-white border-t border-slate-200">
        {/* Expandable Code Snippet Input */}
        {showCodeInput && (
          <div className="mb-3 rounded-xl border border-emerald-300 bg-slate-900 p-3 shadow-inner">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="flex items-center gap-1 font-mono text-emerald-400">
                <Code2 className="w-3.5 h-3.5" />
                Paste your {profile.language} code here:
              </span>
              <button
                onClick={() => setShowCodeInput(false)}
                className="text-slate-400 hover:text-white"
              >
                Hide
              </button>
            </div>
            <textarea
              rows={5}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder={`# Paste your ${profile.language} code snippet here...\ndef example():\n    pass`}
              className="w-full bg-slate-950 text-emerald-300 font-mono text-xs sm:text-sm p-2.5 rounded-lg border border-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        )}

        {/* Input Bar */}
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setShowCodeInput(!showCodeInput)}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
              showCodeInput || codeSnippet
                ? "bg-emerald-50 border-emerald-400 text-emerald-800 ring-1 ring-emerald-400"
                : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
            title="Attach or paste code"
          >
            <Code2 className="w-4 h-4 text-emerald-600" />
            <span className="hidden sm:inline">
              {showCodeInput ? "Code Open" : "Paste Code"}
            </span>
          </button>

          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Ask a question about ${profile.language} (e.g., "Why does this happen?", "Can you explain this with an analogy?")...`}
              className="w-full resize-none max-h-32 px-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-slate-900 placeholder:text-slate-400 bg-slate-50/50"
            />
          </div>

          <button
            type="button"
            onClick={() => handleSend()}
            disabled={isLoading || (!input.trim() && !codeSnippet.trim())}
            className={`p-2.5 rounded-xl font-bold transition-all flex items-center justify-center ${
              !isLoading && (input.trim() || codeSnippet.trim())
                ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/25 cursor-pointer transform active:scale-95"
                : "bg-slate-200 text-slate-400 cursor-not-allowed"
            }`}
            title="Send Message"
          >
            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </div>

        <div className="flex items-center justify-between mt-2 text-[11px] text-slate-500 px-1">
          <span>Press <strong>Enter</strong> to send, <strong>Shift + Enter</strong> for newline</span>
          <span className="hidden sm:inline">Mentor replies with explanations, breakdown & practice tasks</span>
        </div>
      </div>
    </div>
  );
}

function getSuggestedPrompts(profile: LearnerProfile): string[] {
  const lang = profile.language;
  switch (profile.goal) {
    case "concept":
      return [
        `Explain how loops work in ${lang} using a real-world analogy.`,
        `What is the difference between variables and constants in ${lang}?`,
        `How do functions take arguments and return values?`,
      ];
    case "debug":
      return [
        `I'm getting an unexpected error in my code. Can you help me find it?`,
        `Why does my loop run infinitely or crash?`,
        `What is the best way to trace errors in ${lang}?`,
      ];
    case "project":
      return [
        `I want to build a small beginner project in ${lang}. Where should I start?`,
        `How should I structure the files and functions for my project?`,
        `Can we break down the requirements into small steps?`,
      ];
    case "interview":
      return [
        `Give me a common ${profile.skillLevel} coding problem in ${lang} with hints first.`,
        `Explain how to calculate time complexity (Big-O) simply.`,
        `What are the most important data structures in ${lang}?`,
      ];
    default:
      return [
        `Can you guide me through a core concept in ${lang}?`,
        `What are the best practices for writing clean code in ${lang}?`,
      ];
  }
}
