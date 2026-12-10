/**
 * Light/dark theme.
 *
 * The theme lives in a `data-theme` attribute on `<html>`; the CSS variables in
 * `globals.css` key off it. The user's explicit choice is saved in
 * `localStorage`; without one, the operating system preference is used.
 */

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "homeward-todo:theme";

export const THEME_ATTRIBUTE = "data-theme";

/** The theme the server renders, before the browser's preference is known. */
export const DEFAULT_THEME: Theme = "light";

const DARK_QUERY = "(prefers-color-scheme: dark)";

type Listener = () => void;

const listeners = new Set<Listener>();

/** The choice made in this tab. Used even if saving it to storage failed. */
let chosen: Theme | null = null;

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

function darkQuery(): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return null;
  }
  return window.matchMedia(DARK_QUERY);
}

/** The saved choice, or `null` when there is none. */
export function getStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

export function getSystemTheme(): Theme {
  return darkQuery()?.matches ? "dark" : "light";
}

/** The theme to show: this tab's choice, else the saved one, else the system's. */
export function resolveTheme(): Theme {
  return chosen ?? getStoredTheme() ?? getSystemTheme();
}

export function getServerTheme(): Theme {
  return DEFAULT_THEME;
}

/** Writes the theme to `<html data-theme>`. */
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute(THEME_ATTRIBUTE, theme);
}

function emit(): void {
  for (const listener of listeners) listener();
}

/** Applies and saves an explicit choice. */
export function setTheme(theme: Theme): void {
  chosen = theme;
  applyTheme(theme);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage is unavailable; the choice still holds for this page.
  }
  emit();
}

/** Forgets this tab's choice and follows storage / the system again. */
export function syncThemeFromStorage(): void {
  chosen = null;
  applyTheme(resolveTheme());
  emit();
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key === null || event.key === THEME_STORAGE_KEY) {
    syncThemeFromStorage();
  }
}

function handleSystemChange(): void {
  applyTheme(resolveTheme());
  emit();
}

export function subscribeTheme(listener: Listener): () => void {
  if (listeners.size === 0) {
    window.addEventListener("storage", handleStorageEvent);
    darkQuery()?.addEventListener("change", handleSystemChange);
  }
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", handleStorageEvent);
      darkQuery()?.removeEventListener("change", handleSystemChange);
    }
  };
}

/**
 * Runs inline in `<head>`, while the browser is still parsing the HTML, so the
 * right theme is set before the first paint and there is no flash. It has to
 * be a self-contained string and mirror `resolveTheme` above.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t!=="light"&&t!=="dark"){t=window.matchMedia(${JSON.stringify(
  DARK_QUERY,
)}).matches?"dark":"light"}document.documentElement.setAttribute(${JSON.stringify(
  THEME_ATTRIBUTE,
)},t)}catch(e){}})()`;
