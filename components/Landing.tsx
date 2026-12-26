"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  CodeXml,
  Languages,
  Lightbulb,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle";

const Mascot = dynamic(() => import("./Mascot"), { ssr: false, loading: () => <div className="ld-pip-slot" /> });
const LandingChallenge = dynamic(() => import("./LandingChallenge"), {
  ssr: false,
  loading: () => <div className="lc skeleton" style={{ height: 440 }} />,
});

const features = [
  {
    icon: Lightbulb,
    title: "Hints before answers",
    text: "Pip asks a guiding question first and only shows a full solution when you ask for it.",
  },
  {
    icon: ShieldCheck,
    title: "A real, safe sandbox",
    text: "Your JavaScript runs in an isolated engine in your browser, with every test case shown.",
  },
  {
    icon: Languages,
    title: "English, Urdu or Roman Urdu",
    text: "Pick the language you think in. Code and identifiers always stay intact.",
  },
  {
    icon: BarChart3,
    title: "Progress you can see",
    text: "Streaks, weak topics and achievements are built only from what you actually do.",
  },
];

const steps = [
  ["Pick a goal", "Choose a language, your level and what you want: a concept, a bug, a project or interview practice."],
  ["Ask or paste code", "Explain what is stuck. Pip replies with one clear hint and a small check."],
  ["Test your fix", "Run it in the lab. Pip reacts to every result and suggests what to practice next."],
];

export default function Landing() {
  const router = useRouter();
  return (
    <div className="ld">
      <header className="ld-nav">
        <div className="wrap ld-nav-row">
          <Link href="/" className="brand" aria-label="AI Coding Mentor home">
            <span className="logomark">
              <CodeXml size={20} strokeWidth={2.4} />
            </span>
            AI Coding Mentor
          </Link>
          <nav className="ld-links" aria-label="Page sections">
            <a href="#challenge">Try it</a>
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
          </nav>
          <div className="row">
            <ThemeToggle />
            <Link className="quiet ld-hide-sm" href="/dashboard">
              Dashboard
            </Link>
            <Link className="primary" href="/mentor">
              Start learning
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="wrap ld-hero" aria-labelledby="ld-title">
          <div className="ld-copy">
            <p className="eyebrow rise">
              <span className="accent-line" /> Your patient AI coding mentor
            </p>
            <h1 id="ld-title" className="rise rise-1">
              Learn to code with a mentor that <span className="grad">hints first.</span>
            </h1>
            <p className="ld-lead rise rise-2">
              Fix real bugs, run real tests and get guidance at your level. Pip watches your code, thinks with you
              and celebrates when it passes.
            </p>
            <div className="hero-cta rise rise-3">
              <Link className="primary ld-big" href="/mentor">
                <Sparkles size={17} /> Start learning free
              </Link>
              <a className="quiet ld-big" href="#challenge">
                Fix a bug now <ArrowRight size={16} />
              </a>
            </div>
            <ul className="ld-langs rise rise-4" aria-label="Explanation languages">
              <li>English</li>
              <li lang="ur" dir="rtl">
                اردو
              </li>
              <li>Roman Urdu</li>
              <li>No account needed</li>
            </ul>
          </div>
          <div className="ld-stage rise rise-2" aria-hidden="true">
            <div className="ld-halo" />
            <span className="float-chip ld-chip c1">
              hint <em>1/2</em>: check the remainder
            </span>
            <span className="float-chip ld-chip c2">
              isEven(4) <em>→</em> <b>true</b>
            </span>
            <span className="float-chip ld-chip c3">
              <b>4 / 4</b> cases pass
            </span>
            <Mascot size={340} greet />
          </div>
        </section>

        <section id="challenge" className="wrap ld-section ld-try" aria-labelledby="try-title">
          <div className="ld-section-head">
            <p className="eyebrow">Live challenge</p>
            <h2 id="try-title">Fix your first bug in under a minute</h2>
            <p className="muted">
              Edit the function, then press Run code. This is the same sandbox the practice lab uses.
            </p>
          </div>
          <LandingChallenge openLab={() => router.push("/mentor?tab=practice")} />
        </section>

        <section id="features" className="wrap ld-section" aria-labelledby="features-title">
          <div className="ld-section-head">
            <p className="eyebrow">Why it works</p>
            <h2 id="features-title">Built for learning, not copy-pasting</h2>
          </div>
          <ul className="ld-features">
            {features.map(({ icon: Icon, title, text }) => (
              <li key={title} className="panel">
                <span className="ld-icon">
                  <Icon size={20} />
                </span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="how" className="wrap ld-section" aria-labelledby="how-title">
          <div className="ld-section-head">
            <p className="eyebrow">How it works</p>
            <h2 id="how-title">Three steps, one hint at a time</h2>
          </div>
          <ol className="ld-steps">
            {steps.map(([title, text], i) => (
              <li key={title}>
                <span className="ld-step-num">{i + 1}</span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="wrap ld-section">
          <div className="ld-cta">
            <div>
              <h2>Ready when you are.</h2>
              <p>Start as a guest. Your progress stays in this browser.</p>
            </div>
            <div className="row wrap-row">
              <Link className="primary ld-big" href="/mentor">
                <MessageSquareText size={17} /> Open the mentor
              </Link>
              <Link className="quiet ld-big ld-cta-ghost" href="/mentor?tab=practice">
                Go to the lab
              </Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap ld-foot">
        <span>AI Coding Mentor</span>
        <span className="muted">MIT licensed · Hints first, answers when you ask.</span>
      </footer>
    </div>
  );
}
