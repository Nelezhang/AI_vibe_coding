"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { apiRequest } from "@/lib/client-api";
import { useTheme } from "@/components/ThemeProvider";
import type { Preferences } from "@/lib/types";

const colors: { value: Preferences["color"]; label: string; swatch: string }[] = [
  { value: "sage", label: "Sage", swatch: "#527a61" },
  { value: "ocean", label: "Ocean", swatch: "#47728b" },
  { value: "plum", label: "Plum", swatch: "#806084" },
];

export function AppearanceSettings() {
  const { preferences, setPreferences } = useTheme();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await apiRequest<{ preferences: Preferences }>("/api/preferences", {
        method: "PATCH",
        body: JSON.stringify({ font: preferences.font, color: preferences.color }),
      });
      setPreferences(response.preferences);
      setMessage("Your appearance choices are saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="form-panel">
      <Link className="back-link" href="/">← Back to your lists</Link>
      <p className="eyebrow">Make it feel like yours</p>
      <h1>Appearance</h1>
      <p className="lead">Choose a type style and color theme. Your choices are saved for next time.</p>
      <form onSubmit={(event) => void save(event)}>
        <div className="preference-field">
          <label htmlFor="font">Font</label>
          <select id="font" value={preferences.font} onChange={(event) => setPreferences({ ...preferences, font: event.target.value as Preferences["font"] })}>
            <option value="system">Simple sans serif</option>
            <option value="serif">Classic serif</option>
            <option value="mono">Monospaced</option>
          </select>
        </div>
        <fieldset className="preference-field">
          <legend>Color theme</legend>
          <div className="swatch-options">
            {colors.map((option) => (
              <button
                className="swatch"
                style={{ "--swatch": option.swatch } as CSSProperties}
                type="button"
                aria-pressed={preferences.color === option.value}
                key={option.value}
                onClick={() => setPreferences({ ...preferences, color: option.value })}
              >
                <span className="swatch-dot" aria-hidden="true" />
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="preview-text">A small preview: one helpful step at a time.</p>
        <button className="button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save appearance"}</button>
      </form>
      {message && <p className="status-message" role="status">{message}</p>}
      {error && <p className="status-message error" role="alert">{error}</p>}
    </section>
  );
}
