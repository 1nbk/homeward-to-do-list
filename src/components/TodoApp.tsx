"use client";

import { useRef, useState } from "react";

import { useHydrated } from "@/hooks/useHydrated";
import { taskActions, useSaveFailed, useTasks } from "@/hooks/useTasks";
import { useToday } from "@/hooks/useToday";
import {
  countActive,
  countCompleted,
  filterTasks,
  formatCompletedCount,
} from "@/lib/tasks";
import type { Filter } from "@/lib/types";

import { ConfirmDialog } from "./ConfirmDialog";
import { SaveErrorBanner } from "./SaveErrorBanner";
import { TaskFooter } from "./TaskFooter";
import { TaskForm } from "./TaskForm";
import { TaskList } from "./TaskList";
import { TaskToolbar } from "./TaskToolbar";

/** A destructive action waiting for the user to confirm it. */
type PendingConfirmation =
  | { kind: "delete"; id: string; title: string }
  | { kind: "clearCompleted"; count: number };

/**
 * The interactive part of the page. Tasks come from the store (backed by
 * `localStorage`); the filter and the search text are plain view state.
 */
export function TodoApp() {
  const hydrated = useHydrated();
  const tasks = useTasks();
  const saveFailed = useSaveFailed();
  const today = useToday();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  const [pending, setPending] = useState<PendingConfirmation | null>(null);

  const visibleTasks = filterTasks(tasks, filter, query);
  const completedCount = countCompleted(tasks);

  // Deleting is permanent, so both ways of doing it ask first.
  function requestDelete(id: string) {
    const task = tasks.find((candidate) => candidate.id === id);
    if (task) setPending({ kind: "delete", id, title: task.title });
  }

  function requestClearCompleted() {
    if (completedCount > 0) setPending({ kind: "clearCompleted", count: completedCount });
  }

  function confirmPending() {
    if (pending?.kind === "delete") taskActions.remove(pending.id);
    if (pending?.kind === "clearCompleted") taskActions.clearCompleted();
    setPending(null);
    // The button that opened the dialog is now gone (deleted row) or disabled
    // (nothing left to clear), so focus can't return to it. Send it to the
    // list heading instead of losing it to <body>.
    listHeadingRef.current?.focus();
  }

  return (
    <>
      <section aria-labelledby="add-task-heading">
        <h2 id="add-task-heading" className="sr-only">
          Add a task
        </h2>
        <TaskForm tasks={tasks} today={today} onAdd={taskActions.add} />
      </section>

      <SaveErrorBanner visible={saveFailed} onRetry={taskActions.retrySave} />

      <section aria-labelledby="task-list-heading" className="flex flex-col gap-3">
        <h2
          id="task-list-heading"
          ref={listHeadingRef}
          tabIndex={-1}
          className="rounded text-lg font-semibold"
        >
          Your tasks
        </h2>

        <TaskToolbar
          filter={filter}
          onFilterChange={setFilter}
          query={query}
          onQueryChange={setQuery}
        />

        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
          {hydrated ? (
            <>
              <TaskList
                tasks={visibleTasks}
                allTasks={tasks}
                today={today}
                onToggle={taskActions.toggle}
                onUpdate={taskActions.update}
                onDelete={requestDelete}
              />
              <TaskFooter
                activeCount={countActive(tasks)}
                canClearCompleted={completedCount > 0}
                onClearCompleted={requestClearCompleted}
              />
            </>
          ) : (
            // Shown in the server HTML and until saved tasks have been read,
            // so returning users never see a false "No tasks yet".
            <p className="px-4 py-10 text-center text-muted">Loading your tasks…</p>
          )}
        </div>
      </section>

      {pending?.kind === "delete" && (
        <ConfirmDialog
          title="Delete task?"
          message={`Are you sure you want to delete "${pending.title}"? This can't be undone.`}
          confirmLabel="Delete"
          onConfirm={confirmPending}
          onCancel={() => setPending(null)}
        />
      )}
      {pending?.kind === "clearCompleted" && (
        <ConfirmDialog
          title={`Delete ${formatCompletedCount(pending.count)}?`}
          message="This can't be undone."
          confirmLabel="Delete"
          onConfirm={confirmPending}
          onCancel={() => setPending(null)}
        />
      )}
    </>
  );
}
