"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/client-api";
import { DEFAULT_PREFERENCES, type Preferences } from "@/lib/types";

type ThemeContextValue = {
  preferences: Preferences;
  setPreferences: (preferences: Preferences) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  preferences: DEFAULT_PREFERENCES,
  setPreferences: () => undefined,
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<{ preferences: Preferences }>("/api/preferences")
      .then(({ preferences: saved }) => {
        if (active) setPreferences(saved);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Could not load appearance settings.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.body.dataset.font = preferences.font;
    document.body.dataset.color = preferences.color;
  }, [preferences]);

  const value = useMemo(() => ({ preferences, setPreferences }), [preferences]);
  return (
    <ThemeContext.Provider value={value}>
      {error && <p className="global-error" role="status">Appearance settings could not be loaded: {error}</p>}
      {children}
    </ThemeContext.Provider>
  );
}
