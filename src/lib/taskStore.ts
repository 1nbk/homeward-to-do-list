/**
 * A tiny external store for the task list, built for `useSyncExternalStore`.
 *
 * Why a store instead of `useState` + `useEffect`:
 * - The server snapshot is always an empty list, so the server HTML and the
 *   first client render are identical and hydration cannot mismatch.
 * - `localStorage` is only read on the client, the first time React asks for
 *   the client snapshot.
 * - Other tabs are followed through the `storage` event.
 *
 * The in-memory list is the source of truth while the page is open, so the app
 * keeps working for the session even when writes to storage fail. A failed
 * write is remembered in `saveFailed` so the UI can tell the user.
 */

import { createId } from "./id";
import { loadTasks, saveTasks, TASKS_STORAGE_KEY } from "./storage";
import * as logic from "./tasks";
import type { Task, TaskDraft, TaskPatch } from "./types";

type Listener = () => void;
type Update = (tasks: readonly Task[]) => readonly Task[];

const SERVER_SNAPSHOT: readonly Task[] = [];

const listeners = new Set<Listener>();

/** `null` until the first client read. */
let tasks: readonly Task[] | null = null;

/** True when the latest attempt to write to storage did not succeed. */
let saveFailed = false;

function emit(): void {
  for (const listener of listeners) listener();
}

function handleStorageEvent(event: StorageEvent): void {
  // `key` is null when the whole storage area was cleared.
  if (event.key === null || event.key === TASKS_STORAGE_KEY) {
    refreshTasksFromStorage();
  }
}

/** Snapshot used on the server and during hydration. */
export function getServerSnapshot(): readonly Task[] {
  return SERVER_SNAPSHOT;
}

/** Current tasks. Reads `localStorage` once, on first use. */
export function getSnapshot(): readonly Task[] {
  if (tasks === null) tasks = loadTasks();
  return tasks;
}

export function subscribe(listener: Listener): () => void {
  if (listeners.size === 0) {
    window.addEventListener("storage", handleStorageEvent);
  }
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", handleStorageEvent);
    }
  };
}

/** Whether the most recent save failed (storage full or blocked). */
export function getSaveFailedSnapshot(): boolean {
  return saveFailed;
}

export function getSaveFailedServerSnapshot(): boolean {
  return false;
}

/** Drops the in-memory list and reads storage again. */
export function refreshTasksFromStorage(): void {
  tasks = loadTasks();
  saveFailed = false;
  emit();
}

function persist(next: readonly Task[]): void {
  saveFailed = !saveTasks(next);
}

function dispatch(update: Update): void {
  const current = getSnapshot();
  const next = update(current);
  if (next === current) return;
  tasks = next;
  persist(next);
  emit();
}

/**
 * The only way to change the task list. Each action delegates to a pure
 * function from `tasks.ts`; ids and timestamps are created here, at the edge.
 */
export const taskActions = {
  /** Returns `false` when the title is empty and nothing was added. */
  add(draft: TaskDraft): boolean {
    const task = logic.createTask(draft, createId(), new Date());
    if (task === null) return false;
    dispatch((current) => logic.addTask(current, task));
    return true;
  },
  update(id: string, patch: TaskPatch): void {
    dispatch((current) => logic.updateTask(current, id, patch));
  },
  toggle(id: string): void {
    dispatch((current) => logic.toggleTask(current, id));
  },
  remove(id: string): void {
    dispatch((current) => logic.deleteTask(current, id));
  },
  clearCompleted(): void {
    dispatch(logic.clearCompleted);
  },
  /** Tries again to write the current tasks after a failed save. */
  retrySave(): void {
    persist(getSnapshot());
    emit();
  },
} as const;
