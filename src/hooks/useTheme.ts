import { useCallback, useLayoutEffect, useSyncExternalStore } from "react";

import {
  applyTheme,
  getServerTheme,
  resolveTheme,
  setTheme,
  subscribeTheme,
  type Theme,
} from "@/lib/theme";

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const theme = useSyncExternalStore(subscribeTheme, resolveTheme, getServerTheme);

  // The inline script in the layout already set the attribute before paint.
  // In development, Strict Mode's remount resets <html> to its JSX attributes,
  // so put it back. In production this is a no-op.
  useLayoutEffect(() => {
    applyTheme(resolveTheme());
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolveTheme() === "dark" ? "light" : "dark");
  }, []);

  return { theme, toggleTheme };
}
