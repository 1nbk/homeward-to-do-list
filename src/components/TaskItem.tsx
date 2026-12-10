"use client";

import { useEffect, useId, useRef, useState } from "react";

import { formatDueDate } from "@/lib/dates";
import { isOverdue } from "@/lib/tasks";
import type { Task } from "@/lib/types";
import type { TaskValues } from "@/lib/validation";

import { PencilIcon, TrashIcon } from "./icons";
import { PriorityBadge } from "./PriorityBadge";
import { iconButtonClass } from "./styles";
import { TaskEditForm } from "./TaskEditForm";

interface TaskItemProps {
  task: Task;
  /** Every existing task, so the editor can refuse a duplicate. */
  allTasks: readonly Task[];
  /** Today as `YYYY-MM-DD`, used to flag overdue tasks. */
  today: string | null;
  onToggle: (id: string) => void;
  onUpdate: (id: string, values: TaskValues) => void;
  onDelete: (id: string) => void;
}

/** One row of the list, switching between a read view and an inline editor. */
export function TaskItem({
  task,
  allTasks,
  today,
  onToggle,
  onUpdate,
  onDelete,
}: TaskItemProps) {
  const checkboxId = useId();
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const [editing, setEditing] = useState(false);

  // When the editor closes, hand focus back to the button that opened it so
  // keyboard users carry on from where they were.
  useEffect(() => {
    if (wasEditing.current && !editing) editButtonRef.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  if (editing) {
    return (
      <li className="flex p-4">
        <TaskEditForm
          task={task}
          tasks={allTasks}
          today={today}
          onSave={(values) => {
            onUpdate(task.id, values);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  const overdue = isOverdue(task, today);

  return (
    // An overdue item gets a coloured edge as well as the "Overdue" text, so
    // it stands out in a long list without relying on colour alone.
    <li
      className={`flex items-start gap-1 border-l-4 py-2 pr-2 ${
        overdue ? "border-l-danger" : "border-l-transparent"
      }`}
    >
      {/* The padded wrapper makes the small checkbox a 44px touch target. */}
      <span className="flex size-11 shrink-0 items-center justify-center">
        <input
          id={checkboxId}
          type="checkbox"
          checked={task.completed}
          onChange={() => onToggle(task.id)}
          className="size-5 cursor-pointer accent-accent"
        />
      </span>

      <div className="min-w-0 flex-1 py-2.5">
        <label
          htmlFor={checkboxId}
          className={`block cursor-pointer leading-6 break-words ${
            task.completed ? "text-muted line-through" : "text-fg"
          }`}
        >
          {task.title}
        </label>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <PriorityBadge priority={task.priority} />
          {task.dueDate && (
            <span className={overdue ? "font-semibold text-danger" : undefined}>
              {overdue ? "Overdue: " : "Due "}
              <time dateTime={task.dueDate}>{formatDueDate(task.dueDate)}</time>
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0">
        <button
          ref={editButtonRef}
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`Edit item: ${task.title}`}
          title="Edit"
          className={iconButtonClass}
        >
          <PencilIcon />
        </button>
        <button
          type="button"
          onClick={() => onDelete(task.id)}
          aria-label={`Delete item: ${task.title}`}
          title="Delete"
          className={`${iconButtonClass} hover:text-danger`}
        >
          <TrashIcon />
        </button>
      </div>
    </li>
  );
}
