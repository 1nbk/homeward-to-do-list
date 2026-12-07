import { useId, useRef, useState, type FormEvent, type RefObject } from "react";

import type { Priority, Task } from "@/lib/types";
import {
  getTitleCounter,
  isPastDate,
  validateTask,
  type TaskErrors,
  type TaskValues,
  type TitleCounter,
} from "@/lib/validation";

interface FormValues {
  title: string;
  /** The date input's value: `YYYY-MM-DD`, or an empty string for no date. */
  dueDate: string;
  priority: Priority;
}

interface UseTaskFormOptions {
  initial: FormValues;
  /** Every existing task, for the duplicate check. */
  tasks: readonly Task[];
  /** Today as `YYYY-MM-DD`, or `null` before it is known. */
  today: string | null;
  /** When editing: the task being edited. */
  editing?: Task;
  /** Called with clean, validated values. */
  onSubmit: (values: TaskValues) => void;
  /** Empty the form after a successful submit (the "add" form). */
  resetOnSubmit?: boolean;
}

/** What the fields need in order to render. Plain data and callbacks only. */
export interface TaskFieldsState {
  ids: {
    title: string;
    titleError: string;
    titleCounter: string;
    dueDate: string;
    dueDateError: string;
    dueDateNote: string;
    priority: string;
  };
  values: FormValues;
  setTitle: (value: string) => void;
  setDueDate: (value: string) => void;
  setPriority: (value: Priority) => void;
  /** Re-reads whether the date field holds a partly typed date. */
  syncDateInput: () => void;
  /** Errors to show. Empty until the first failed submit. */
  errors: TaskErrors;
  counter: TitleCounter;
  /** True when editing a task whose unchanged due date has already passed. */
  keepsOverdueDate: boolean;
  today: string | null;
}

export interface TaskForm {
  fields: TaskFieldsState;
  /** Refs are kept apart from `fields` so render code never reads through them. */
  titleRef: RefObject<HTMLInputElement | null>;
  dueDateRef: RefObject<HTMLInputElement | null>;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

/**
 * State and behaviour shared by the add form and the inline editor.
 *
 * The rules themselves live in `lib/validation.ts`; this hook decides *when*
 * to show their results. Nothing is flagged while the user is still typing a
 * first attempt. After a failed submit the errors are recomputed on every
 * change, so each message disappears the moment its field is fixed.
 */
export function useTaskForm({
  initial,
  tasks,
  today,
  editing,
  onSubmit,
  resetOnSubmit = false,
}: UseTaskFormOptions): TaskForm {
  const id = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const dueDateRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<FormValues>(initial);
  const [dateIncomplete, setDateIncomplete] = useState(false);
  const [attempted, setAttempted] = useState(false);

  const context = {
    tasks,
    today,
    excludeId: editing?.id,
    original: editing?.dueDate,
  };

  const result = validateTask(values, { ...context, incomplete: dateIncomplete });

  /**
   * A date input reports an empty value while a date is only partly typed
   * ("12/mm/yyyy"). `validity.badInput` is the only sign that it is not
   * really empty.
   */
  function readDateIncomplete(): boolean {
    return dueDateRef.current?.validity.badInput ?? false;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const incomplete = readDateIncomplete();
    setDateIncomplete(incomplete);
    const submitted = validateTask(values, { ...context, incomplete });

    if (!submitted.valid) {
      setAttempted(true);
      // Keep the keyboard on the first field that needs fixing.
      if (submitted.errors.title) titleRef.current?.focus();
      else dueDateRef.current?.focus();
      return;
    }

    onSubmit(submitted.values);
    if (resetOnSubmit) {
      setValues(initial);
      setAttempted(false);
      titleRef.current?.focus();
    }
  }

  const fields: TaskFieldsState = {
    ids: {
      title: `${id}-title`,
      titleError: `${id}-title-error`,
      titleCounter: `${id}-title-counter`,
      dueDate: `${id}-due`,
      dueDateError: `${id}-due-error`,
      dueDateNote: `${id}-due-note`,
      priority: `${id}-priority`,
    },
    values,
    setTitle: (title) => setValues((current) => ({ ...current, title })),
    setDueDate: (dueDate) => setValues((current) => ({ ...current, dueDate })),
    setPriority: (priority) => setValues((current) => ({ ...current, priority })),
    syncDateInput: () => setDateIncomplete(readDateIncomplete()),
    errors: attempted ? result.errors : {},
    counter: getTitleCounter(values.title),
    keepsOverdueDate:
      editing?.dueDate != null &&
      values.dueDate === editing.dueDate &&
      isPastDate(editing.dueDate, today),
    today,
  };

  return { fields, titleRef, dueDateRef, handleSubmit };
}
