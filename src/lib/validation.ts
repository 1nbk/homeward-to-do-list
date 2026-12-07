/**
 * Every validation rule in the app, in one place.
 *
 * All functions here are pure: they take the input and whatever context a rule
 * needs (the existing tasks, today's date) and return a result. Nothing reads
 * the DOM, storage or the clock, so each rule can be unit tested directly.
 *
 * The rules:
 * - Title: required after trimming, repeated whitespace collapsed, at most
 *   200 characters, and not the same as another active task.
 * - Due date: optional; if set it must be a real date and not in the past.
 *   A task that already has a past date may keep it while other fields change.
 * - Priority: low, medium or high; anything else becomes medium.
 * - Saved data: unreadable or malformed entries are skipped, never thrown on.
 */

import { isValidDateString } from "./dates";
import type { Priority, Task } from "./types";

/* ------------------------------------------------------------------ */
/* Priority                                                            */
/* ------------------------------------------------------------------ */

export const PRIORITIES: readonly Priority[] = ["low", "medium", "high"];

export const DEFAULT_PRIORITY: Priority = "medium";

export function isPriority(value: unknown): value is Priority {
  return PRIORITIES.includes(value as Priority);
}

/** Returns the value when it is a known priority, otherwise medium. */
export function normalizePriority(value: unknown): Priority {
  return isPriority(value) ? value : DEFAULT_PRIORITY;
}

/* ------------------------------------------------------------------ */
/* Title                                                               */
/* ------------------------------------------------------------------ */

export const TITLE_MAX_LENGTH = 200;

/** The character counter appears once this few characters remain. */
export const COUNTER_THRESHOLD = 20;

export const TITLE_MESSAGES = {
  required: "Enter a task. It can't be empty.",
  tooLong: `Keep the task to ${TITLE_MAX_LENGTH} characters or fewer.`,
  duplicate: "You already have an active task with this text.",
} as const;

/** Trims the title and collapses every run of whitespace to a single space. */
export function normalizeTitle(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/** Length in characters as a person counts them, so an emoji counts once. */
export function titleLength(title: string): number {
  return Array.from(title).length;
}

/**
 * True when another *active* task has the same text, ignoring case and
 * spacing. `excludeId` is the task being edited, so it never clashes with
 * itself.
 */
export function isDuplicateTitle(
  title: string,
  tasks: readonly Task[],
  excludeId?: string,
): boolean {
  const wanted = normalizeTitle(title).toLowerCase();
  return tasks.some(
    (task) =>
      !task.completed &&
      task.id !== excludeId &&
      normalizeTitle(task.title).toLowerCase() === wanted,
  );
}

export type FieldResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export interface TitleContext {
  /** Existing tasks, for the duplicate check. */
  tasks?: readonly Task[];
  /** Id of the task being edited, if any. */
  excludeId?: string;
}

export function validateTitle(raw: string, context: TitleContext = {}): FieldResult<string> {
  const title = normalizeTitle(raw);
  if (title === "") return { ok: false, error: TITLE_MESSAGES.required };
  if (titleLength(title) > TITLE_MAX_LENGTH) {
    return { ok: false, error: TITLE_MESSAGES.tooLong };
  }
  if (isDuplicateTitle(title, context.tasks ?? [], context.excludeId)) {
    return { ok: false, error: TITLE_MESSAGES.duplicate };
  }
  return { ok: true, value: title };
}

export interface TitleCounter {
  /** Characters used, after trimming and collapsing spaces. */
  length: number;
  /** Characters left; negative when over the limit. */
  remaining: number;
  /** Whether the counter should be shown yet. */
  visible: boolean;
  overLimit: boolean;
  /**
   * Text for a screen-reader live region. It is only non-empty at a few
   * milestones so that it does not interrupt on every keystroke.
   */
  announcement: string;
}

export function getTitleCounter(raw: string): TitleCounter {
  const length = titleLength(normalizeTitle(raw));
  const remaining = TITLE_MAX_LENGTH - length;
  const overLimit = remaining < 0;

  let announcement = "";
  if (overLimit) announcement = `Over the ${TITLE_MAX_LENGTH} character limit.`;
  else if (remaining === 0) announcement = "Character limit reached.";
  else if (remaining === COUNTER_THRESHOLD || remaining === COUNTER_THRESHOLD / 2) {
    announcement = `${remaining} characters left.`;
  }

  return {
    length,
    remaining,
    visible: remaining <= COUNTER_THRESHOLD,
    overLimit,
    announcement,
  };
}

/* ------------------------------------------------------------------ */
/* Due date                                                            */
/* ------------------------------------------------------------------ */

export const DUE_DATE_MESSAGES = {
  invalid: "Enter a complete, valid date or leave it empty.",
  past: "The due date can't be in the past.",
} as const;

/** True when `date` (`YYYY-MM-DD`) is before `today`. Today itself is not past. */
export function isPastDate(date: string, today: string | null): boolean {
  return today !== null && date < today;
}

export interface DueDateContext {
  /** Today as `YYYY-MM-DD`, or `null` when it is not known. */
  today: string | null;
  /**
   * The date the task already has, when editing. A past date that is left
   * unchanged is allowed, so an overdue task can still be renamed or
   * re-prioritised.
   */
  original?: string | null;
  /** True when the date field holds a partly typed date the browser can't read. */
  incomplete?: boolean;
}

export function validateDueDate(
  raw: string | null | undefined,
  context: DueDateContext,
): FieldResult<string | null> {
  if (context.incomplete) return { ok: false, error: DUE_DATE_MESSAGES.invalid };

  const value = (raw ?? "").trim();
  if (value === "") return { ok: true, value: null };
  if (!isValidDateString(value)) return { ok: false, error: DUE_DATE_MESSAGES.invalid };

  const unchanged = context.original != null && value === context.original;
  if (isPastDate(value, context.today) && !unchanged) {
    return { ok: false, error: DUE_DATE_MESSAGES.past };
  }
  return { ok: true, value };
}

/* ------------------------------------------------------------------ */
/* A whole task form                                                   */
/* ------------------------------------------------------------------ */

export interface TaskInput {
  title: string;
  dueDate: string | null | undefined;
  priority: unknown;
}

export interface TaskValues {
  title: string;
  dueDate: string | null;
  priority: Priority;
}

export interface TaskErrors {
  title?: string;
  dueDate?: string;
}

export type TaskContext = TitleContext & DueDateContext;

export type TaskValidation =
  | { valid: true; values: TaskValues; errors: TaskErrors }
  | { valid: false; errors: TaskErrors };

/** Validates the add and edit forms. Reports every field's error at once. */
export function validateTask(input: TaskInput, context: TaskContext): TaskValidation {
  const title = validateTitle(input.title, context);
  const dueDate = validateDueDate(input.dueDate, context);
  const priority = normalizePriority(input.priority);

  const errors: TaskErrors = {};
  if (!title.ok) errors.title = title.error;
  if (!dueDate.ok) errors.dueDate = dueDate.error;

  if (title.ok && dueDate.ok) {
    return {
      valid: true,
      values: { title: title.value, dueDate: dueDate.value, priority },
      errors,
    };
  }
  return { valid: false, errors };
}

/* ------------------------------------------------------------------ */
/* Saved data                                                          */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Checks one saved entry and returns a clean task, or `null` when the entry
 * can't be trusted. An unknown priority is repaired to medium; any other
 * problem means the entry is skipped. A past due date is fine here: it is
 * simply an overdue task.
 */
export function sanitizeStoredTask(value: unknown): Task | null {
  if (!isRecord(value)) return null;
  const { id, title, completed, dueDate, createdAt } = value;

  if (typeof id !== "string" || id === "") return null;
  if (typeof title !== "string") return null;
  if (typeof completed !== "boolean") return null;
  if (typeof createdAt !== "string") return null;
  if (dueDate !== null && !isValidDateString(dueDate)) return null;

  const cleanTitle = normalizeTitle(title);
  if (cleanTitle === "" || titleLength(cleanTitle) > TITLE_MAX_LENGTH) return null;

  return {
    id,
    title: cleanTitle,
    completed,
    priority: normalizePriority(value.priority),
    dueDate,
    createdAt,
  };
}

/**
 * Turns the raw saved string into tasks. Nothing saved, invalid JSON or the
 * wrong shape gives an empty list. Bad entries and repeated ids are skipped
 * and the valid ones are kept. Never throws.
 */
export function parseStoredTasks(raw: string | null): Task[] {
  if (raw === null) return [];

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const seen = new Set<string>();
  const tasks: Task[] = [];
  for (const entry of data) {
    const task = sanitizeStoredTask(entry);
    if (task === null || seen.has(task.id)) continue;
    seen.add(task.id);
    tasks.push(task);
  }
  return tasks;
}
