"use client";

import type { Task } from "@/lib/types";
import type { TaskValues } from "@/lib/validation";

import { TaskItem } from "./TaskItem";

interface TaskListProps {
  /** The tasks to show, after filtering and searching. */
  tasks: readonly Task[];
  /** Every task, used for the empty message and the duplicate check. */
  allTasks: readonly Task[];
  today: string | null;
  onToggle: (id: string) => void;
  onUpdate: (id: string, values: TaskValues) => void;
  onDelete: (id: string) => void;
}

export function TaskList({
  tasks,
  allTasks,
  today,
  onToggle,
  onUpdate,
  onDelete,
}: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-muted">
        {allTasks.length === 0
          ? "No items yet. Add your first one above."
          : "No items match your filter or search."}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {tasks.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          allTasks={allTasks}
          today={today}
          onToggle={onToggle}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
}
