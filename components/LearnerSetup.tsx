"use client";

import React, { useState } from "react";
import { LearnerProfile, SkillLevel, MentorGoal } from "@/lib/types";
import { Sparkles, Code2, GraduationCap, Target, ArrowRight } from "lucide-react";

interface LearnerSetupProps {
  onStart: (profile: LearnerProfile) => void;
  initialProfile?: LearnerProfile | null;
}

const LANGUAGES = [
  { id: "Python", label: "Python", icon: "🐍" },
  { id: "JavaScript", label: "JavaScript", icon: "⚡" },
  { id: "TypeScript", label: "TypeScript", icon: "🔷" },
  { id: "C++", label: "C++", icon: "⚙️" },
  { id: "Java", label: "Java", icon: "☕" },
  { id: "Go", label: "Go", icon: "🦫" },
  { id: "Rust", label: "Rust", icon: "🦀" },
  { id: "HTML/CSS", label: "HTML / CSS", icon: "🌐" },
  { id: "SQL", label: "SQL", icon: "🗄️" },
];

const SKILL_LEVELS: { id: SkillLevel; label: string; desc: string }[] = [
  {
    id: "beginner",
    label: "Beginner",
    desc: "Starting fresh or learning basics & fundamentals",
  },
  {
    id: "intermediate",
    label: "Intermediate",
    desc: "Comfortable with syntax, building scripts & projects",
  },
  {
    id: "advanced",
    label: "Advanced",
    desc: "Polishing complex architectures, algorithms & speed",
  },
];

const GOALS: { id: MentorGoal; label: string; desc: string; icon: string }[] = [
  {
    id: "concept",
    label: "Learn a Concept",
    desc: "Understand tricky topics with real-world analogies",
    icon: "💡",
  },
  {
    id: "debug",
    label: "Debug Code",
    desc: "Understand what broke, why it broke, and how to fix it",
    icon: "🐞",
  },
  {
    id: "project",
    label: "Build a Project",
    desc: "Break ideas down into achievable, bite-sized milestones",
    icon: "🏗️",
  },
  {
    id: "interview",
    label: "Interview Prep",
    desc: "Practice coding problems, clean reasoning & complexity",
    icon: "🎯",
  },
];

export default function LearnerSetup({ onStart, initialProfile }: LearnerSetupProps) {
  const [language, setLanguage] = useState<string>(initialProfile?.language || "Python");
  const [customLanguage, setCustomLanguage] = useState<string>("");
  const [skillLevel, setSkillLevel] = useState<SkillLevel>(initialProfile?.skillLevel || "beginner");
  const [goal, setGoal] = useState<MentorGoal>(initialProfile?.goal || "concept");
  const [customGoal, setCustomGoal] = useState<string>(initialProfile?.customGoal || "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalLang = language === "Other" && customLanguage.trim() ? customLanguage.trim() : language;
    onStart({
      language: finalLang,
      skillLevel,
      goal,
      customGoal: customGoal.trim() || undefined,
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-sm font-semibold mb-3">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          Welcome to Your Coding Journey
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          AI Coding Mentor
        </h1>
        <p className="mt-2 text-slate-600 text-base sm:text-lg max-w-xl mx-auto">
          Patient, encouraging guidance designed to help you truly understand programming concepts, fix bugs, and build confidence.
        </p>
      </div>

      {/* Setup Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl border border-slate-200/80 p-6 sm:p-8 space-y-8">
        {/* Step 1: Programming Language */}
        <div>
          <label className="flex items-center gap-2 text-lg font-bold text-slate-900 mb-3">
            <Code2 className="w-5 h-5 text-emerald-600" />
            1. Select Your Programming Language
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {LANGUAGES.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => setLanguage(item.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                  language === item.id
                    ? "bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-400/40 shadow-sm"
                    : "bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          {language === "Other" && (
            <input
              type="text"
              placeholder="Type your language (e.g. Kotlin, Swift, PHP)..."
              value={customLanguage}
              onChange={(e) => setCustomLanguage(e.target.value)}
              className="mt-3 w-full px-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          )}
        </div>

        {/* Step 2: Skill Level */}
        <div>
          <label className="flex items-center gap-2 text-lg font-bold text-slate-900 mb-3">
            <GraduationCap className="w-5 h-5 text-emerald-600" />
            2. What is Your Experience Level?
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SKILL_LEVELS.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => setSkillLevel(item.id)}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  skillLevel === item.id
                    ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400/40 shadow-sm"
                    : "bg-slate-50/70 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <div className="font-semibold text-slate-900 capitalize text-sm sm:text-base">
                  {item.label}
                </div>
                <div className="text-xs text-slate-500 mt-1">{item.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Step 3: Learning Goal */}
        <div>
          <label className="flex items-center gap-2 text-lg font-bold text-slate-900 mb-3">
            <Target className="w-5 h-5 text-emerald-600" />
            3. What is Your Main Goal Today?
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {GOALS.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => setGoal(item.id)}
                className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all ${
                  goal === item.id
                    ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400/40 shadow-sm"
                    : "bg-slate-50/70 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <span className="text-2xl mt-0.5">{item.icon}</span>
                <div>
                  <div className="font-semibold text-slate-900 text-sm sm:text-base">
                    {item.label}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Optional: Specific topic or questions you want to focus on:
            </label>
            <input
              type="text"
              placeholder="e.g., Recursion, Async/Await, debugging an IndexError, building a Todo app..."
              value={customGoal}
              onChange={(e) => setCustomGoal(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            />
          </div>
        </div>

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            className="w-full py-3.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <span>Start Mentoring Session</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
