"use client";

import { useState } from "react";
import { saveDisplayName } from "@/lib/profile";
import { cleanName } from "@/lib/names";

export default function NamePrompt({ label = "What should Pip call you?", autoFocus = false }: { label?: string; autoFocus?: boolean }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const name = cleanName(value);
    if (!name) return setError("Enter the name you would like to use.");
    setBusy(true);
    try {
      await saveDisplayName(name);
    } catch {
      setError("Could not save your name. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="name-prompt" onSubmit={submit} noValidate>
      <label htmlFor="name-prompt">{label}</label>
      <div className="name-row">
        <input
          id="name-prompt"
          value={value}
          autoFocus={autoFocus}
          maxLength={60}
          autoComplete="given-name"
          placeholder="Your first name"
          aria-invalid={Boolean(error)}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
          }}
        />
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save name"}
        </button>
      </div>
      {error && <p className="field-msg">{error}</p>}
    </form>
  );
}
