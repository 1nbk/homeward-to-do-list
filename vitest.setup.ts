import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { createElement, type AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, vi } from "vitest";

import { syncThemeFromStorage } from "@/lib/theme";

// Tests never talk to Next.js routing or to Supabase. Links become plain
// anchors here; each test file mocks the Server Actions or the Supabase
// client it needs (see `src/test/fakeSupabase.ts`).
vi.mock("next/link", () => ({
  default: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) =>
    createElement("a", { href, ...rest }),
}));

// Every test starts like a first visit: empty storage and a fresh theme.
beforeEach(() => {
  window.localStorage.clear();
  syncThemeFromStorage();
});

afterEach(() => {
  cleanup();
});