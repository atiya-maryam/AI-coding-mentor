"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogIn, LogOut, Monitor, Moon, Save, Sun, Trash2 } from "lucide-react";
import { KEYS, settingsSchema, type Settings, type Theme } from "@/lib/learning";
import { applyTheme, storedTheme } from "@/lib/theme";
import { setCompanionMode, useCompanionMode } from "@/lib/companion";
import { loadProfile } from "@/lib/profile";
import { cleanName } from "@/lib/names";
import { setGuestCookie, signOut, useLearner } from "@/lib/use-learning";
import { supabaseConfig } from "@/lib/supabase/config";

const languages = ["JavaScript", "Python", "TypeScript", "C++", "Java", "Go", "Rust", "HTML/CSS", "SQL"];
const themes: { id: Theme; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

export default function SettingsForm() {
  const learner = useLearner();
  const router = useRouter();
  const companion = useCompanionMode();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!learner) return;
    let live = true;
    learner.store
      .load()
      .then((s) => {
        if (!live) return;
        // The local theme choice is the source of truth on this device for guests.
        setSettings(learner.store.kind === "guest" ? { ...s.settings, theme: storedTheme() } : s.settings);
      })
      .catch(() => live && setStatus({ ok: false, text: "Could not load your settings." }));
    return () => {
      live = false;
    };
  }, [learner]);

  if (!learner || !settings) {
    return (
      <div className="settings" role="status" aria-busy="true" aria-label="Loading settings">
        <div className="skeleton block taller" />
        <div className="skeleton block" />
      </div>
    );
  }

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setStatus(null);
    setSettings({ ...settings, [key]: value });
    if (key === "theme") applyTheme(value as Theme);
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!learner || !settings) return;
    const parsed = settingsSchema.safeParse(settings);
    if (!parsed.success) {
      return setStatus({ ok: false, text: "Use letters, numbers or symbols like + and # for the language." });
    }
    setBusy(true);
    try {
      await learner.store.saveSettings({ ...parsed.data, displayName: cleanName(parsed.data.displayName) });
      applyTheme(parsed.data.theme);
      // The sidebar, dashboard and onboarding read the name from the shared profile.
      await loadProfile(true);
      setStatus({ ok: true, text: "Settings saved." });
    } catch {
      setStatus({ ok: false, text: "Could not save your settings. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  function clearGuest() {
    if (!confirm("Delete this browser's saved progress, attempts and settings?")) return;
    for (const key of Object.values(KEYS)) localStorage.removeItem(key);
    window.location.reload();
  }

  async function leave() {
    if (learner?.store.kind === "account") await signOut();
    else setGuestCookie(false);
    router.replace("/login");
    router.refresh();
  }

  const known = languages.includes(settings.language);
  return (
    <div className="settings">
      <div className="settings-head rise">
        <div>
          <p className="eyebrow">Settings</p>
          <h1>Profile and preferences</h1>
        </div>
      </div>
      <form className="panel settings-form" onSubmit={save}>
        <h2>Profile</h2>
        <label>
          Display name
          <input
            value={settings.displayName}
            maxLength={60}
            autoComplete="nickname"
            onChange={(e) => set("displayName", e.target.value)}
            placeholder="How the dashboard greets you"
          />
        </label>
        <div className="two">
          <label>
            Default language
            <span className="select">
              <select
                value={known ? settings.language : "Other"}
                onChange={(e) => set("language", e.target.value === "Other" ? "" : e.target.value)}
              >
                {[...languages, "Other"].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
              <ChevronDown size={16} />
            </span>
          </label>
          <label>
            Explain in
            <span className="select">
              <select
                value={settings.explainIn}
                onChange={(e) => set("explainIn", e.target.value as Settings["explainIn"])}
              >
                <option value="auto">Auto-detect</option>
                <option value="english">English</option>
                <option value="roman-urdu">Roman Urdu</option>
                <option value="urdu">Urdu</option>
              </select>
              <ChevronDown size={16} />
            </span>
          </label>
        </div>
        {!known && (
          <label>
            Custom language
            <input
              value={settings.language}
              maxLength={40}
              required
              onChange={(e) => set("language", e.target.value)}
              placeholder="e.g. Kotlin"
            />
          </label>
        )}
        <fieldset>
          <legend>Experience level</legend>
          <div className="segments">
            {(["beginner", "intermediate", "advanced"] as const).map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={settings.skillLevel === level}
                onClick={() => set("skillLevel", level)}
              >
                {level}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Companion</legend>
          <div className="segments">
            {(
              [
                ["on", "Follows my work"],
                ["min", "Minimized"],
                ["off", "Hidden"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={companion === id} onClick={() => setCompanionMode(id)}>
                {label}
              </button>
            ))}
          </div>
          <p className="field-help">Saved right away on this device. You can also drag, minimize or hide Pip directly.</p>
        </fieldset>
        <fieldset>
          <legend>Theme</legend>
          <div className="segments">
            {themes.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={settings.theme === id} onClick={() => set("theme", id)}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
        </fieldset>
        {status && (
          <p role={status.ok ? "status" : "alert"} className={status.ok ? "success" : "notice"}>
            {status.text}
          </p>
        )}
        <button className="primary" disabled={busy}>
          <Save size={16} /> {busy ? "Saving…" : "Save settings"}
        </button>
      </form>

      <section className="panel settings-form">
        <h2>Account</h2>
        {learner.store.kind === "account" ? (
          <>
            <p className="muted">Signed in as {learner.email}. Chats, attempts and progress sync to your account.</p>
            <div className="row">
              <Link className="quiet" href="/reset-password">
                Change password
              </Link>
              <button className="quiet" onClick={leave}>
                <LogOut size={15} /> Sign out
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">
              You are learning as a guest. Your progress stays in this browser.
            </p>
            <div className="row wrap-row">
              {supabaseConfig() && (
                <>
                  <Link className="primary" href="/signup">
                    Create an account
                  </Link>
                  <Link className="quiet" href="/login">
                    <LogIn size={15} /> Sign in
                  </Link>
                </>
              )}
              <button className="quiet" onClick={clearGuest}>
                <Trash2 size={15} /> Delete guest data
              </button>
              <button className="quiet" onClick={leave}>
                Exit guest mode
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
