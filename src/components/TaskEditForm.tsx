"use client";

import { useEffect, type KeyboardEvent } from "react";

import { useTaskForm } from "@/hooks/useTaskForm";
import type { Task } from "@/lib/types";
import type { TaskValues } from "@/lib/validation";

import { primaryButtonClass, secondaryButtonClass } from "./styles";
import { TaskFields } from "./TaskFields";

interface TaskEditFormProps {
  task: Task;
  /** Every existing task, so a duplicate can be refused. */
  tasks: readonly Task[];
  today: string | null;
  onSave: (values: TaskValues) => void;
  onCancel: () => void;
}

/**
 * Inline editor for one task. Enter (or Save) commits, Escape (or Cancel)
 * discards. The draft lives here, so cancelling never touches the saved task.
 *
 * The same rules apply as when adding, with one exception: a due date that
 * has already passed may be left as it is, so an overdue task can still be
 * renamed or re-prioritised.
 */
export function TaskEditForm({ task, tasks, today, onSave, onCancel }: TaskEditFormProps) {
  const { fields, titleRef, dueDateRef, handleSubmit } = useTaskForm({
    initial: {
      title: task.title,
      dueDate: task.dueDate ?? "",
      priority: task.priority,
    },
    tasks,
    today,
    editing: task,
    onSubmit: onSave,
  });

  // Move the keyboard straight into the field when editing starts.
  useEffect(() => {
    titleRef.current?.focus();
    titleRef.current?.select();
  }, [titleRef]);

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      noValidate
      aria-label={`Edit item: ${task.title}`}
      className="flex-1 space-y-3"
    >
      <TaskFields
        form={fields}
        titleRef={titleRef}
        dueDateRef={dueDateRef}
        titleLabel="Item"
        dueDateLabel="Due date"
        rowClassName="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-start"
      />

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={secondaryButtonClass}>
          Cancel
        </button>
        <button type="submit" className={primaryButtonClass}>
          Save
        </button>
      </div>
    </form>
  );
}
