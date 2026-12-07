import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";

import { refreshTasksFromStorage } from "@/lib/taskStore";
import { syncThemeFromStorage } from "@/lib/theme";

// Every test starts like a first visit: empty storage and fresh stores.
beforeEach(() => {
  window.localStorage.clear();
  refreshTasksFromStorage();
  syncThemeFromStorage();
});

afterEach(() => {
  cleanup();
});
