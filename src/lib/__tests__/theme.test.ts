import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getStoredTheme,
  getSystemTheme,
  resolveTheme,
  setTheme,
  subscribeTheme,
  syncThemeFromStorage,
  THEME_STORAGE_KEY,
  themeInitScript,
} from "@/lib/theme";

function mockSystemTheme(prefersDark: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: prefersDark,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

function currentAttribute(): string | null {
  return document.documentElement.getAttribute("data-theme");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("resolveTheme", () => {
  it("falls back to light when nothing is saved and the system has no preference", () => {
    expect(getStoredTheme()).toBeNull();
    expect(resolveTheme()).toBe("light");
  });

  it("follows the operating system when nothing is saved", () => {
    mockSystemTheme(true);
    expect(getSystemTheme()).toBe("dark");
    expect(resolveTheme()).toBe("dark");
  });

  it("prefers the saved choice over the operating system", () => {
    mockSystemTheme(true);
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    expect(resolveTheme()).toBe("light");
  });

  it("ignores an unrecognised saved value", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(getStoredTheme()).toBeNull();
    expect(resolveTheme()).toBe("light");
  });
});

describe("setTheme", () => {
  it("applies, saves and announces the choice", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);

    setTheme("dark");

    expect(currentAttribute()).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(resolveTheme()).toBe("dark");
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("still switches for this page when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    setTheme("dark");

    expect(currentAttribute()).toBe("dark");
    expect(resolveTheme()).toBe("dark");
  });
});

describe("syncing", () => {
  it("follows a change made in another tab", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);
    setTheme("dark");
    listener.mockClear();

    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY }));

    expect(currentAttribute()).toBe("light");
    expect(resolveTheme()).toBe("light");
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("syncThemeFromStorage re-applies the saved theme", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    syncThemeFromStorage();
    expect(currentAttribute()).toBe("dark");
  });
});

describe("themeInitScript", () => {
  function runScript(): void {
    // The script is our own constant; running it is the point of the test.
    new Function(themeInitScript)();
  }

  it("applies the saved theme", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    document.documentElement.setAttribute("data-theme", "light");
    runScript();
    expect(currentAttribute()).toBe("dark");
  });

  it("falls back to the operating system preference", () => {
    mockSystemTheme(true);
    runScript();
    expect(currentAttribute()).toBe("dark");
  });

  it("agrees with resolveTheme", () => {
    mockSystemTheme(false);
    window.localStorage.setItem(THEME_STORAGE_KEY, "nonsense");
    runScript();
    expect(currentAttribute()).toBe(resolveTheme());
  });
});
