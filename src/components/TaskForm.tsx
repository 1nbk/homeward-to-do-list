"use client";

import { useTaskForm } from "@/hooks/useTaskForm";
import type { Priority, Task } from "@/lib/types";
import { DEFAULT_PRIORITY, type TaskValues } from "@/lib/validation";

import { primaryButtonClass } from "./styles";
import { TaskFields } from "./TaskFields";

const EMPTY_FORM: { title: string; dueDate: string; priority: Priority } = {
  title: "",
  dueDate: "",
  priority: DEFAULT_PRIORITY,
};

interface TaskFormProps {
  /** Every existing task, so a duplicate can be refused. */
  tasks: readonly Task[];
  /** Today as `YYYY-MM-DD`, so a past due date can be refused. */
  today: string | null;
  onAdd: (values: TaskValues) => void;
}

/** The "add a task" form: a required title plus an optional due date and priority. */
export function TaskForm({ tasks, today, onAdd }: TaskFormProps) {
  const { fields, titleRef, dueDateRef, handleSubmit } = useTaskForm({
    initial: EMPTY_FORM,
    tasks,
    today,
    onSubmit: onAdd,
    resetOnSubmit: true,
  });

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-3 rounded-xl border border-border bg-surface p-4 shadow-sm"
    >
      <TaskFields
        form={fields}
        titleRef={titleRef}
        dueDateRef={dueDateRef}
        titleLabel="New task"
        titlePlaceholder="What needs doing?"
        dueDateLabel={
          <>
            Due date <span className="font-normal text-muted">(optional)</span>
          </>
        }
        rowClassName="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start"
      >
        {/* Lines the button up with the inputs, which sit below a label. */}
        <button type="submit" className={`${primaryButtonClass} sm:mt-6`}>
          Add task
        </button>
      </TaskFields>
    </form>
  );
}
