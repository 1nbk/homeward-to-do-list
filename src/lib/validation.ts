/**
 * Every validation rule in the app, in one place.
 *
 * All functions here are pure: they take the input and whatever context a rule
 * needs (the existing tasks, today's date) and return a result. Nothing reads
 * the DOM, the database or the clock, so each rule can be unit tested
 * directly, and the same functions run in the browser and on the server.
 *
 * The rules:
 * - Title: required after trimming, repeated whitespace collapsed, at most
 *   200 characters, and not the same as another open item in the list.
 * - Due date: optional; if set it must be a real date and not in the past.
 *   An item that already has a past date may keep it while other fields change.
 * - Priority: low, medium or high; anything else becomes medium.
 * - List name: required after trimming, at most 100 characters.
 * - Email and password: both required; a new password needs 8+ characters.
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
  required: "Enter an item. It can't be empty.",
  tooLong: `Keep the item to ${TITLE_MAX_LENGTH} characters or fewer.`,
  duplicate: "You already have an open item with this text.",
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
/* List name                                                           */
/* ------------------------------------------------------------------ */

export const LIST_NAME_MAX_LENGTH = 100;

export const LIST_NAME_MESSAGES = {
  required: "Enter a list name. It can't be empty.",
  tooLong: `Keep the list name to ${LIST_NAME_MAX_LENGTH} characters or fewer.`,
} as const;

/** A list name is required and at most 100 characters. Two lists may share a name. */
export function validateListName(raw: string): FieldResult<string> {
  const name = normalizeTitle(raw);
  if (name === "") return { ok: false, error: LIST_NAME_MESSAGES.required };
  if (titleLength(name) > LIST_NAME_MAX_LENGTH) {
    return { ok: false, error: LIST_NAME_MESSAGES.tooLong };
  }
  return { ok: true, value: name };
}

/* ------------------------------------------------------------------ */
/* Email and password                                                  */
/* ------------------------------------------------------------------ */

export const PASSWORD_MIN_LENGTH = 8;

export const EMAIL_MAX_LENGTH = 254;

export const CREDENTIAL_MESSAGES = {
  emailRequired: "Enter your email address.",
  emailInvalid: "Enter a valid email address, like name@example.com.",
  passwordRequired: "Enter your password.",
  passwordTooShort: `Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`,
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AuthMode = "login" | "signup";

export interface CredentialInput {
  email: string;
  password: string;
}

export interface CredentialErrors {
  email?: string;
  password?: string;
}

export type CredentialValidation =
  | { valid: true; values: CredentialInput; errors: CredentialErrors }
  | { valid: false; errors: CredentialErrors };

/**
 * Validates the log in and sign up forms. Both need an email and a password;
 * the minimum password length is only enforced when creating an account, so
 * the log in form never hints at what an existing password looks like.
 * The password is never trimmed: spaces in it are the user's choice.
 */
export function validateCredentials(
  input: CredentialInput,
  mode: AuthMode,
): CredentialValidation {
  const email = input.email.trim();
  const password = input.password;
  const errors: CredentialErrors = {};

  if (email === "") errors.email = CREDENTIAL_MESSAGES.emailRequired;
  else if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.email = CREDENTIAL_MESSAGES.emailInvalid;
  }

  if (password === "") errors.password = CREDENTIAL_MESSAGES.passwordRequired;
  else if (mode === "signup" && titleLength(password) < PASSWORD_MIN_LENGTH) {
    errors.password = CREDENTIAL_MESSAGES.passwordTooShort;
  }

  if (errors.email || errors.password) return { valid: false, errors };
  return { valid: true, values: { email, password }, errors };
}

/* ------------------------------------------------------------------ */
/* Ids                                                                 */
/* ------------------------------------------------------------------ */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a UUID, the only kind of id the database accepts. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

