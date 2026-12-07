"use client";

import { useTheme } from "@/hooks/useTheme";

import { MoonIcon, SunIcon } from "./icons";
import { iconButtonClass } from "./styles";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const next = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className={`${iconButtonClass} border border-border bg-surface`}
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
