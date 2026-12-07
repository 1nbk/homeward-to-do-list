import { TASKS_STORAGE_KEY } from "@/lib/storage";
import { refreshTasksFromStorage } from "@/lib/taskStore";
import type { Task } from "@/lib/types";

let counter = 0;

/** Builds a valid task for tests. Override only the fields a test cares about. */
export function makeTask(overrides: Partial<Task> = {}): Task {
  counter += 1;
  return {
    id: `task-${counter}`,
    title: `Task ${counter}`,
    completed: false,
    priority: "medium",
    dueDate: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

/** Puts tasks in `localStorage`, as if they were saved on an earlier visit. */
export function seedStoredTasks(tasks: readonly Task[]): void {
  window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  refreshTasksFromStorage();
}

/** Simulates a page reload: the in-memory state is dropped and storage is read again. */
export function simulateReload(): void {
  refreshTasksFromStorage();
}
