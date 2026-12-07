"use client";

import type { ReactNode, RefObject } from "react";

import type { TaskFieldsState } from "@/hooks/useTaskForm";
import { normalizePriority, PRIORITIES, TITLE_MAX_LENGTH } from "@/lib/validation";

import { FieldError } from "./FieldError";
import { PRIORITY_LABELS } from "./PriorityBadge";
import { fieldClass, labelClass } from "./styles";

interface TaskFieldsProps {
  form: TaskFieldsState;
  titleRef: RefObject<HTMLInputElement | null>;
  dueDateRef: RefObject<HTMLInputElement | null>;
  titleLabel: string;
  titlePlaceholder?: string;
  dueDateLabel: ReactNode;
  /** Layout of the row holding the due date, the priority and `children`. */
  rowClassName: string;
  /** Extra content for that row, such as a submit button. */
  children?: ReactNode;
}

/** Joins the ids that exist into an `aria-describedby` value. */
function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  return ids.filter(Boolean).join(" ") || undefined;
}

/**
 * The title, due date and priority fields, with their error messages and the
 * character counter. Used by both the add form and the inline editor so the
 * two always validate and behave the same way.
 */
export function TaskFields({
  form,
  titleRef,
  dueDateRef,
  titleLabel,
  titlePlaceholder,
  dueDateLabel,
  rowClassName,
  children,
}: TaskFieldsProps) {
  const { ids, values, errors, counter } = form;

  return (
    <>
      <div>
        <div className="mb-1 flex items-baseline justify-between gap-3">
          <label htmlFor={ids.title} className="text-sm font-medium text-fg">
            {titleLabel}
          </label>
          {counter.visible && (
            <span
              id={ids.titleCounter}
              className={`text-xs tabular-nums ${
                counter.overLimit ? "font-semibold text-danger" : "text-muted"
              }`}
            >
              {counter.length} / {TITLE_MAX_LENGTH}
              <span className="sr-only"> characters used</span>
            </span>
          )}
        </div>
        {/* No maxLength: pasted text is kept whole and flagged, not silently cut. */}
        <input
          ref={titleRef}
          id={ids.title}
          type="text"
          value={values.title}
          onChange={(event) => form.setTitle(event.target.value)}
          placeholder={titlePlaceholder}
          autoComplete="off"
          aria-required="true"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={describedBy(
            errors.title && ids.titleError,
            counter.visible && ids.titleCounter,
          )}
          className={fieldClass}
        />
        <FieldError id={ids.titleError} message={errors.title} />
        {/* Spoken only at a few milestones, not on every keystroke. */}
        <span className="sr-only" aria-live="polite">
          {counter.announcement}
        </span>
      </div>

      <div className={rowClassName}>
        <div>
          <label htmlFor={ids.dueDate} className={labelClass}>
            {dueDateLabel}
          </label>
          <input
            ref={dueDateRef}
            id={ids.dueDate}
            type="date"
            value={values.dueDate}
            // The picker starts at today, except while an overdue task keeps
            // its old date: a `min` there would make the browser itself
            // report the field as invalid.
            min={form.keepsOverdueDate ? undefined : (form.today ?? undefined)}
            onChange={(event) => {
              form.setDueDate(event.target.value);
              form.syncDateInput();
            }}
            onBlur={form.syncDateInput}
            aria-invalid={errors.dueDate ? true : undefined}
            aria-describedby={describedBy(
              errors.dueDate && ids.dueDateError,
              form.keepsOverdueDate && ids.dueDateNote,
            )}
            className={fieldClass}
          />
          <FieldError id={ids.dueDateError} message={errors.dueDate} />
          {form.keepsOverdueDate && (
            <p id={ids.dueDateNote} className="mt-1 text-sm text-muted">
              <span className="font-semibold text-danger">Overdue.</span> You can keep
              this date or choose a new one.
            </p>
          )}
        </div>

        <div>
          <label htmlFor={ids.priority} className={labelClass}>
            Priority
          </label>
          <select
            id={ids.priority}
            value={values.priority}
            onChange={(event) => form.setPriority(normalizePriority(event.target.value))}
            className={fieldClass}
          >
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
        </div>

        {children}
      </div>
    </>
  );
}
