import type { List, Task } from "@/lib/types";

let counter = 0;

/** A valid UUID that is different for every number. */
export function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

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

/** Builds a valid list for tests. */
export function makeList(overrides: Partial<List> = {}): List {
  counter += 1;
  return {
    id: `list-${counter}`,
    name: `List ${counter}`,
    openCount: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}