"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import {
  addItem,
  clearCompletedItems,
  deleteItem,
  setItemCompleted,
  updateItem,
} from "@/app/actions/items";
import { useSyncedList } from "@/hooks/useSyncedList";
import { useToday } from "@/hooks/useToday";
import { createId } from "@/lib/id";
import { HOME_PATH } from "@/lib/routes";
import {
  addTask,
  clearCompleted,
  countActive,
  countCompleted,
  createTask,
  deleteTask,
  filterTasks,
  formatCompletedCount,
  sortTasks,
  updateTask,
} from "@/lib/tasks";
import type { Filter, Task } from "@/lib/types";
import type { TaskValues } from "@/lib/validation";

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

interface ListViewProps {
  list: { id: string; name: string };
  /** The list's items as the server loaded them, newest first. */
  items: readonly Task[];
}

/**
 * One list and its items. The items come from the server; each change is
 * shown at once and saved through a Server Action (see `useSyncedList`).
 * The filter and the search text are plain view state.
 */
export function ListView({ list, items: serverItems }: ListViewProps) {
  const { items, perform, saveError, retry, dismissError } = useSyncedList(serverItems);
  const today = useToday();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  const [pending, setPending] = useState<PendingConfirmation | null>(null);

  // Done items always sit below the open ones.
  const visibleTasks = sortTasks(filterTasks(items, filter, query));
  const completedCount = countCompleted(items);

  function handleAdd(values: TaskValues) {
    const task = createTask(values, createId(), new Date());
    if (task === null) return;
    perform({
      apply: (current) => addTask(current, task),
      save: () => addItem(list.id, { id: task.id, ...values }),
    });
  }

  function handleUpdate(id: string, values: TaskValues) {
    perform({
      apply: (current) => updateTask(current, id, values),
      save: () => updateItem(id, values),
    });
  }

  function handleToggle(id: string) {
    const task = items.find((candidate) => candidate.id === id);
    if (!task) return;
    const completed = !task.completed;
    perform({
      apply: (current) =>
        current.map((candidate) =>
          candidate.id === id ? { ...candidate, completed } : candidate,
        ),
      save: () => setItemCompleted(id, completed),
    });
  }

  // Deleting is permanent, so both ways of doing it ask first.
  function requestDelete(id: string) {
    const task = items.find((candidate) => candidate.id === id);
    if (task) setPending({ kind: "delete", id, title: task.title });
  }

  function requestClearCompleted() {
    if (completedCount > 0) setPending({ kind: "clearCompleted", count: completedCount });
  }

  function confirmPending() {
    if (pending?.kind === "delete") {
      const { id } = pending;
      perform({
        apply: (current) => deleteTask(current, id),
        save: () => deleteItem(id),
      });
    }
    if (pending?.kind === "clearCompleted") {
      perform({
        apply: clearCompleted,
        save: () => clearCompletedItems(list.id),
      });
    }
    setPending(null);
    // The button that opened the dialog is now gone (deleted row) or disabled
    // (nothing left to clear), so focus can't return to it. Send it to the
    // list heading instead of losing it to <body>.
    listHeadingRef.current?.focus();
  }

  return (
    <>
      <div>
        <Link
          href={HOME_PATH}
          className="inline-flex h-11 items-center rounded text-sm font-medium text-accent hover:underline"
        >
          <span aria-hidden="true">&larr;&nbsp;</span>All lists
        </Link>
        <h1 className="text-3xl font-bold tracking-tight break-words">{list.name}</h1>
      </div>

      <section aria-labelledby="add-item-heading">
        <h2 id="add-item-heading" className="sr-only">
          Add an item
        </h2>
        <TaskForm tasks={items} today={today} onAdd={handleAdd} />
      </section>

      <SaveErrorBanner message={saveError} onRetry={retry} onDismiss={dismissError} />

      <section aria-labelledby="item-list-heading" className="flex flex-col gap-3">
        <h2
          id="item-list-heading"
          ref={listHeadingRef}
          tabIndex={-1}
          className="rounded text-lg font-semibold"
        >
          Items
        </h2>

        <TaskToolbar
          filter={filter}
          onFilterChange={setFilter}
          query={query}
          onQueryChange={setQuery}
        />

        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
          <TaskList
            tasks={visibleTasks}
            allTasks={items}
            today={today}
            onToggle={handleToggle}
            onUpdate={handleUpdate}
            onDelete={requestDelete}
          />
          <TaskFooter
            activeCount={countActive(items)}
            canClearCompleted={completedCount > 0}
            onClearCompleted={requestClearCompleted}
          />
        </div>
      </section>

      {pending?.kind === "delete" && (
        <ConfirmDialog
          title="Delete item?"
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
