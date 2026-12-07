/**
 * Reading and writing tasks in `localStorage`.
 *
 * This file only does the I/O. Deciding which saved entries are valid is a
 * rule, so it lives in `validation.ts` (`parseStoredTasks`). Storage may be
 * missing, blocked (private mode) or full; none of that may crash the app.
 */

import type { Task } from "./types";
import { parseStoredTasks } from "./validation";

/** The `v1` suffix leaves room to change the stored shape later. */
export const TASKS_STORAGE_KEY = "atf-todo:tasks:v1";

/** Reads the saved tasks. Returns an empty list on the server or on failure. */
export function loadTasks(): Task[] {
  if (typeof window === "undefined") return [];
  try {
    return parseStoredTasks(window.localStorage.getItem(TASKS_STORAGE_KEY));
  } catch {
    return [];
  }
}

/** Saves the tasks. Returns `false` when storage is unavailable or full. */
export function saveTasks(tasks: readonly Task[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}
