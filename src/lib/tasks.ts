/**
 * Pure task logic.
 *
 * Nothing in this file touches the DOM, the database, the clock or a random source:
 * ids and timestamps are passed in. Every function returns new data instead of
 * mutating its input, and returns the *same* array when nothing changed so
 * callers can cheaply skip work.
 */

import { isValidDateString } from "./dates";
import type { Filter, Task, TaskDraft, TaskPatch } from "./types";
import {
  isPastDate,
  normalizePriority,
  normalizeTitle,
  TITLE_MAX_LENGTH,
  titleLength,
} from "./validation";

export const FILTERS: readonly Filter[] = ["all", "active", "completed"];

/**
 * The title as it will be stored, or `null` when it is empty or too long.
 * Forms report these problems to the user first (see `validation.ts`); this
 * is the last line of defence so an invalid title can never be stored.
 */
function storableTitle(raw: string): string | null {
  const title = normalizeTitle(raw);
  if (title === "" || titleLength(title) > TITLE_MAX_LENGTH) return null;
  return title;
}

function storableDueDate(raw: string | null | undefined): string | null {
  return isValidDateString(raw) ? raw : null;
}

/** Builds a task from user input. Returns `null` when the title is not valid. */
export function createTask(draft: TaskDraft, id: string, now: Date): Task | null {
  const title = storableTitle(draft.title);
  if (title === null) return null;
  return {
    id,
    title,
    completed: false,
    priority: normalizePriority(draft.priority),
    dueDate: storableDueDate(draft.dueDate),
    createdAt: now.toISOString(),
  };
}

/** Adds a task to the top of the list. */
export function addTask(tasks: readonly Task[], task: Task): Task[] {
  return [task, ...tasks];
}

/**
 * Applies an edit to one task. The list is returned unchanged when the id is
 * unknown or the new title is not valid.
 */
export function updateTask(
  tasks: readonly Task[],
  id: string,
  patch: TaskPatch,
): readonly Task[] {
  const current = tasks.find((task) => task.id === id);
  if (!current) return tasks;

  const next: Task = { ...current };
  if (patch.title !== undefined) {
    const title = storableTitle(patch.title);
    if (title === null) return tasks;
    next.title = title;
  }
  if (patch.priority !== undefined) next.priority = normalizePriority(patch.priority);
  if (patch.dueDate !== undefined) next.dueDate = storableDueDate(patch.dueDate);

  return tasks.map((task) => (task.id === id ? next : task));
}

/** Flips a task between active and completed. */
export function toggleTask(tasks: readonly Task[], id: string): readonly Task[] {
  if (!tasks.some((task) => task.id === id)) return tasks;
  return tasks.map((task) =>
    task.id === id ? { ...task, completed: !task.completed } : task,
  );
}

export function deleteTask(tasks: readonly Task[], id: string): readonly Task[] {
  if (!tasks.some((task) => task.id === id)) return tasks;
  return tasks.filter((task) => task.id !== id);
}

/** Removes every completed task. */
export function clearCompleted(tasks: readonly Task[]): readonly Task[] {
  if (!hasCompleted(tasks)) return tasks;
  return tasks.filter((task) => !task.completed);
}

/**
 * Narrows the list by status and by a case-insensitive title search.
 * A blank query matches everything.
 */
export function filterTasks(
  tasks: readonly Task[],
  filter: Filter,
  query = "",
): readonly Task[] {
  const needle = query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (filter === "active" && task.completed) return false;
    if (filter === "completed" && !task.completed) return false;
    return needle === "" || task.title.toLowerCase().includes(needle);
  });
}

/**
 * Puts open tasks first and done tasks at the bottom. Within each group the
 * existing order (newest first) is kept.
 */
export function sortTasks(tasks: readonly Task[]): readonly Task[] {
  return [
    ...tasks.filter((task) => !task.completed),
    ...tasks.filter((task) => task.completed),
  ];
}

/** "1 open", "3 open": the short count shown next to each list. */
export function formatOpenCount(count: number): string {
  return `${count} open`;
}

/** Number of tasks still to do. */
export function countActive(tasks: readonly Task[]): number {
  return tasks.filter((task) => !task.completed).length;
}

export function hasCompleted(tasks: readonly Task[]): boolean {
  return tasks.some((task) => task.completed);
}

/** Number of finished tasks. */
export function countCompleted(tasks: readonly Task[]): number {
  return tasks.filter((task) => task.completed).length;
}

/** "1 done item", "3 done items". */
export function formatCompletedCount(count: number): string {
  return `${count} done ${count === 1 ? "item" : "items"}`;
}

/** "1 item left", "3 items left". */
export function formatRemaining(count: number): string {
  return `${count} ${count === 1 ? "item" : "items"} left`;
}

/**
 * A task is overdue when it is still active and its due date is before
 * `today` (`YYYY-MM-DD`). Pass `null` when today's date is not known yet.
 */
export function isOverdue(task: Task, today: string | null): boolean {
  if (task.completed || task.dueDate === null) return false;
  return isPastDate(task.dueDate, today);
}
