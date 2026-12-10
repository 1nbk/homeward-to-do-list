export type Priority = "low" | "medium" | "high";

export type Filter = "all" | "active" | "completed";

export interface Task {
  /** Unique, stable identifier. */
  id: string;
  /** Trimmed and never empty. */
  title: string;
  completed: boolean;
  priority: Priority;
  /** Calendar date as `YYYY-MM-DD`, or `null` when the task has no due date. */
  dueDate: string | null;
  /** ISO 8601 timestamp of when the task was created. */
  createdAt: string;
}

/** A named list of tasks, with the number of tasks still open. */
export interface List {
  id: string;
  name: string;
  openCount: number;
  /** ISO 8601 timestamp of when the list was created. */
  createdAt: string;
}

/** What the user supplies when adding a task. */
export interface TaskDraft {
  title: string;
  priority?: Priority;
  dueDate?: string | null;
}

/** The fields a user can change when editing a task. */
export type TaskPatch = Partial<Pick<Task, "title" | "priority" | "dueDate">>;
