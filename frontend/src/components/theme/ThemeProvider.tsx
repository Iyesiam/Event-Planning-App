"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { APPEARANCE_KEY, DEFAULT_APPEARANCE, applyAppearance, readAppearance } from "@/lib/appearance";
import type { Accent, Appearance, Mode } from "@/lib/appearance";

type Theme = Appearance & {
  /** What is on screen right now; differs from `mode` when mode is "system" */
  dark: boolean;
  setMode: (mode: Mode) => void;
  setAccent: (accent: Accent) => void;
  reset: () => void;
};

const ThemeContext = createContext<Theme | null>(null);

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme must be used inside <ThemeProvider>");
  return theme;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearance] = useState<Appearance>(DEFAULT_APPEARANCE);
  const [dark, setDark] = useState(DEFAULT_APPEARANCE.mode === "dark");

  // The <head> script has already applied the saved values; this only syncs React
  useEffect(() => {
    const saved = readAppearance();
    setAppearance(saved);
    setDark(applyAppearance(saved));
  }, []);

  const update = useCallback((next: Appearance) => {
    setAppearance(next);
    setDark(applyAppearance(next));
    try {
      localStorage.setItem(APPEARANCE_KEY, JSON.stringify(next));
    } catch {
      // Private mode or storage disabled: the choice still holds for this visit
    }
  }, []);

  // Follow the operating system while the mode is "system"
  useEffect(() => {
    if (appearance.mode !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setDark(applyAppearance(appearance));
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [appearance]);

  const value = useMemo<Theme>(
    () => ({
      ...appearance,
      dark,
      setMode: (mode) => update({ ...appearance, mode }),
      setAccent: (accent) => update({ ...appearance, accent }),
      reset: () => update(DEFAULT_APPEARANCE),
    }),
    [appearance, dark, update],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
