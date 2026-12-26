"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, Check, CodeXml, LoaderCircle, UserRound } from "lucide-react";
import { emailError, passwordError, passwordScore } from "@/lib/validate";

const Mascot = dynamic(() => import("../Mascot"), { ssr: false, loading: () => <div style={{ width: 210, height: 210 }} /> });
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
  const [values, setValues] = useState<Record<string, string>>({ name: "", email: "", password: "", confirm: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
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
    setTouched({ email: true, password: true, confirm: true });
    if (mode !== "reset" && emailError(email)) return;
    if (mode !== "forgot" && passwordError(password, mode !== "login")) return;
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
  const isNew = mode !== "login";
  const shown = (name: string) => touched[name];
  const emailMsg = emailError(values.email);
  const pwMsg = passwordError(values.password, isNew);
  const confirmMsg = values.confirm !== values.password ? "The passwords do not match." : "";
  const state = (name: string, msg: string) => (!shown(name) ? undefined : msg ? "invalid" : "valid");
  const field = (name: string) => ({
    value: values[name],
    placeholder: " ",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [name]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
  });
  return (
    <main className="auth">
      <section className="auth-art" aria-hidden="true">
        <Link href="/" className="brand" tabIndex={-1}>
          <span className="logomark">
            <CodeXml size={19} strokeWidth={2.4} />
          </span>
          AI Coding Mentor
        </Link>
        <div className="auth-stage">
          <span className="float-chip c1">
            isEven(4) <em>→</em> <b>true ✓</b>
          </span>
          <span className="float-chip c2">
            hint <em>1/2</em>: check the remainder
          </span>
          <span className="float-chip c3">
            <b>4 / 4</b> tests pass
          </span>
          <Mascot size={260} greet mood={done ? "celebrate" : error ? "curious" : undefined} />
        </div>
        <div>
          <h2>Learn with a mentor that hints before it tells.</h2>
          <p>Practice in a real sandbox, ask in English, Urdu or Roman Urdu, and watch your progress build.</p>
          <ul className="auth-points" style={{ marginTop: 18 }}>
            <li>
              <Check size={15} /> Hints first, solutions when you ask
            </li>
            <li>
              <Check size={15} /> Streaks, weak topics and achievements from real activity
            </li>
            <li>
              <Check size={15} /> Guest mode works with no account
            </li>
          </ul>
        </div>
      </section>
      <div className="auth-side">
        <div className="auth-card">
          <Link href="/" className="brand auth-brand">
            <span className="logomark">
              <CodeXml size={19} strokeWidth={2.4} />
            </span>
            AI Coding Mentor
          </Link>
          <div>
            <h1>{text.title}</h1>
            <p className="muted">{text.lead}</p>
          </div>
          {!configured && (
            <div className="guest-card">
              <b>Start learning right away</b>
              <p>No sign-up needed. Your lab progress, streak and settings are saved in this browser.</p>
            </div>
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
            configured &&
            canReset && (
              <form className="auth-form" onSubmit={submit} noValidate>
                {mode === "signup" && (
                  <div className="field">
                    <input id="f-name" name="name" autoComplete="name" maxLength={60} {...field("name")} />
                    <label htmlFor="f-name">Name (optional)</label>
                  </div>
                )}
                {mode !== "reset" && (
                  <div className="field" data-state={state("email", emailMsg)}>
                    <input
                      id="f-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      maxLength={254}
                      aria-invalid={shown("email") && Boolean(emailMsg)}
                      aria-describedby={shown("email") && emailMsg ? "e-email" : undefined}
                      {...field("email")}
                    />
                    <label htmlFor="f-email">Email</label>
                    {shown("email") && !emailMsg && <Check size={16} className="state" aria-hidden="true" />}
                    {shown("email") && emailMsg && (
                      <p className="field-msg" id="e-email">
                        {emailMsg}
                      </p>
                    )}
                  </div>
                )}
                {needsPassword && (
                  <div className="field" data-state={state("password", pwMsg)}>
                    <input
                      id="f-password"
                      name="password"
                      type="password"
                      required
                      maxLength={72}
                      autoComplete={isNew ? "new-password" : "current-password"}
                      aria-invalid={shown("password") && Boolean(pwMsg)}
                      aria-describedby={shown("password") && pwMsg ? "e-password" : isNew ? "h-password" : undefined}
                      {...field("password")}
                    />
                    <label htmlFor="f-password">{mode === "reset" ? "New password" : "Password"}</label>
                    {shown("password") && pwMsg ? (
                      <p className="field-msg" id="e-password">
                        {pwMsg}
                      </p>
                    ) : (
                      isNew && (
                        <>
                          <span className="strength" data-score={passwordScore(values.password)} aria-hidden="true">
                            <i />
                            <i />
                            <i />
                            <i />
                          </span>
                          <p className="field-help" id="h-password">
                            At least 8 characters. Mixing cases, numbers and symbols makes it stronger.
                          </p>
                        </>
                      )
                    )}
                  </div>
                )}
                {mode === "login" && (
                  <Link className="link forgot" href="/forgot-password">
                    Forgot password?
                  </Link>
                )}
                {isNew && needsPassword && (
                  <div className="field" data-state={state("confirm", confirmMsg)}>
                    <input
                      id="f-confirm"
                      name="confirm"
                      type="password"
                      required
                      maxLength={72}
                      autoComplete="new-password"
                      aria-invalid={shown("confirm") && Boolean(confirmMsg)}
                      {...field("confirm")}
                    />
                    <label htmlFor="f-confirm">Confirm password</label>
                    {shown("confirm") && confirmMsg && <p className="field-msg">{confirmMsg}</p>}
                  </div>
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
                  <GoogleIcon /> Google
                </button>
                <button className="quiet" disabled={busy} onClick={() => oauth("github")}>
                  <GitHubIcon /> GitHub
                </button>
              </div>
            </>
          )}
          {(mode === "login" || mode === "signup") && (
            <button className={configured ? "guest" : "primary wide"} onClick={guest}>
              <UserRound size={16} /> Continue as guest <ArrowRight size={15} />
            </button>
          )}
          <p className="auth-switch muted">
            {mode === "login" ? (
              <>
                New here?{" "}
                <Link className="link" href={`/signup?next=${encodeURIComponent(next)}`}>
                  Create an account
                </Link>
              </>
            ) : (
              <>
                {mode === "signup" ? "Already have an account? " : "Remembered it? "}
                <Link className="link" href={`/login?next=${encodeURIComponent(next)}`}>
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </main>
  );
}
