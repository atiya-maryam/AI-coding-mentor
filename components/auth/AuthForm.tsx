"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CodeXml, LoaderCircle, UserRound } from "lucide-react";
import { browserClient } from "@/lib/supabase/browser";
import { safeNext } from "@/lib/redirect";
import { supabaseConfig } from "@/lib/supabase/config";
import { resetLearner, setGuestCookie } from "@/lib/use-learning";

export type AuthMode = "login" | "signup" | "forgot" | "reset";

const copy: Record<AuthMode, { title: string; lead: string; action: string }> = {
  login: { title: "Welcome back", lead: "Sign in to sync your progress across devices.", action: "Sign in" },
  signup: { title: "Create your account", lead: "Save chats, attempts and streaks to your account.", action: "Create account" },
  forgot: { title: "Reset your password", lead: "We will email you a link to choose a new password.", action: "Send reset link" },
  reset: { title: "Choose a new password", lead: "Use at least 8 characters.", action: "Update password" },
};

function GoogleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z" />
    </svg>
  );
}
function GitHubIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.1c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z" />
    </svg>
  );
}

export default function AuthForm({ mode, next: rawNext, initialError }: { mode: AuthMode; next?: string; initialError?: string }) {
  const next = safeNext(rawNext);
  const configured = Boolean(supabaseConfig());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError ?? "");
  const [done, setDone] = useState("");
  const [canReset, setCanReset] = useState(mode !== "reset");
  const text = copy[mode];

  useEffect(() => {
    const db = browserClient();
    if (mode !== "reset" || !db) return;
    void db.auth.getUser().then(({ data }) => {
      setCanReset(Boolean(data.user));
      if (!data.user) setError("This reset link has expired. Request a new one.");
    });
  }, [mode]);

  const callback = (target: string) =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}`;
  const go = (target: string) => {
    resetLearner();
    window.location.assign(target);
  };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const db = browserClient();
    if (!db || busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    setError("");
    if ((mode === "signup" || mode === "reset") && password.length < 8) {
      return setError("Use at least 8 characters for your password.");
    }
    if ((mode === "signup" || mode === "reset") && password !== confirm) {
      return setError("The passwords do not match.");
    }
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setGuestCookie(false);
        return go(next);
      }
      if (mode === "signup") {
        const name = String(form.get("name") ?? "").trim().slice(0, 60);
        const { data, error } = await db.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callback(next), data: name ? { full_name: name } : undefined },
        });
        if (error) throw error;
        setGuestCookie(false);
        if (data.session) return go(next);
        return setDone("Check your inbox to confirm your email, then sign in.");
      }
      if (mode === "forgot") {
        const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: callback("/reset-password") });
        // Same message either way, so the form does not reveal which emails have accounts.
        if (error && error.status !== 400 && error.status !== 422) throw error;
        return setDone("If an account exists for that email, a reset link is on its way.");
      }
      const { error } = await db.auth.updateUser({ password });
      if (error) throw error;
      return go("/dashboard");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: "google" | "github") {
    const db = browserClient();
    if (!db) return;
    setBusy(true);
    setError("");
    const { error } = await db.auth.signInWithOAuth({ provider, options: { redirectTo: callback(next) } });
    if (error) {
      setError(error.message);
      setBusy(false);
    }
  }

  function guest() {
    setGuestCookie(true);
    go(next);
  }

  const needsPassword = mode === "login" || mode === "signup" || mode === "reset";
  return (
    <main className="auth">
      <div className="auth-card panel">
        <Link href="/" className="brand auth-brand">
          <span className="logomark">
            <CodeXml size={21} strokeWidth={2.4} />
          </span>
          AI Coding Mentor
        </Link>
        <div>
          <h1>{text.title}</h1>
          <p className="muted">{text.lead}</p>
        </div>
        {!configured && (
          <p className="notice" role="status">
            Accounts are not set up on this server yet. Continue as a guest: your progress stays in this browser.
          </p>
        )}
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        {done ? (
          <p className="success" role="status">
            {done}
          </p>
        ) : (
          configured && canReset && (
            <form className="auth-form" onSubmit={submit}>
              {mode === "signup" && (
                <label>
                  Name <span className="muted">(optional)</span>
                  <input name="name" autoComplete="name" maxLength={60} />
                </label>
              )}
              {mode !== "reset" && (
                <label>
                  Email
                  <input name="email" type="email" required autoComplete="email" maxLength={254} />
                </label>
              )}
              {needsPassword && (
                <label>
                  <span className="row between">
                    {mode === "reset" ? "New password" : "Password"}
                    {mode === "login" && (
                      <Link className="link fine-link" href="/forgot-password">
                        Forgot password?
                      </Link>
                    )}
                  </span>
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={mode === "login" ? 1 : 8}
                    maxLength={72}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                  />
                </label>
              )}
              {(mode === "signup" || mode === "reset") && (
                <label>
                  Confirm password
                  <input name="confirm" type="password" required maxLength={72} autoComplete="new-password" />
                </label>
              )}
              <button className="primary wide" disabled={busy}>
                {busy ? <LoaderCircle size={17} className="animate-spin" /> : null}
                {text.action}
              </button>
            </form>
          )
        )}
        {configured && (mode === "login" || mode === "signup") && !done && (
          <>
            <div className="divider">
              <span>or</span>
            </div>
            <div className="oauth">
              <button className="quiet" disabled={busy} onClick={() => oauth("google")}>
                <GoogleIcon /> Continue with Google
              </button>
              <button className="quiet" disabled={busy} onClick={() => oauth("github")}>
                <GitHubIcon /> Continue with GitHub
              </button>
            </div>
          </>
        )}
        {(mode === "login" || mode === "signup") && (
          <button className="guest" onClick={guest}>
            <UserRound size={16} /> Continue as guest <ArrowRight size={15} />
          </button>
        )}
        <p className="auth-switch muted">
          {mode === "login" ? (
            <>
              New here? <Link className="link" href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link>
            </>
          ) : (
            <>
              {mode === "signup" ? "Already have an account? " : "Remembered it? "}
              <Link className="link" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
