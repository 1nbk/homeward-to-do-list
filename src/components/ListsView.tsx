"use client";

import { useId, useRef, useState, type FormEvent } from "react";

import { createList, deleteList, renameList } from "@/app/actions/lists";
import { useSyncedList } from "@/hooks/useSyncedList";
import { createId } from "@/lib/id";
import { HOME_PATH } from "@/lib/routes";
import { formatOpenCount } from "@/lib/tasks";
import type { List } from "@/lib/types";
import { validateListName } from "@/lib/validation";

import { ConfirmDialog } from "./ConfirmDialog";
import { FieldError } from "./FieldError";
import { ListRow } from "./ListRow";
import { SaveErrorBanner } from "./SaveErrorBanner";
import { fieldClass, labelClass, primaryButtonClass } from "./styles";

interface ListsViewProps {
  /** The user's lists as the server loaded them, newest first. */
  lists: readonly List[];
}

/**
 * The home page for a signed-in user: every list with its number of open
 * items, a form to create a list, and rename and delete for each one.
 */
export function ListsView({ lists: serverLists }: ListsViewProps) {
  const { items: lists, perform, saveError, retry, dismissError } = useSyncedList(serverLists);
  const formId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [name, setName] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [deleting, setDeleting] = useState<List | null>(null);

  const checked = validateListName(name);
  const nameError = attempted && !checked.ok ? checked.error : undefined;
  const errorId = `${formId}-error`;

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checked.ok) {
      setAttempted(true);
      nameRef.current?.focus();
      return;
    }

    const list: List = {
      id: createId(),
      name: checked.value,
      openCount: 0,
      createdAt: new Date().toISOString(),
    };
    perform({
      apply: (current) => [list, ...current],
      save: () => createList({ id: list.id, name: list.name }),
    });
    setName("");
    setAttempted(false);
    nameRef.current?.focus();
  }

  function handleRename(id: string, newName: string) {
    perform({
      apply: (current) =>
        current.map((list) => (list.id === id ? { ...list, name: newName } : list)),
      save: () => renameList(id, newName),
    });
  }

  function confirmDelete() {
    if (deleting) {
      const { id } = deleting;
      perform({
        apply: (current) => current.filter((list) => list.id !== id),
        save: () => deleteList(id),
      });
    }
    setDeleting(null);
    // The row that held the delete button is gone; keep focus somewhere useful.
    headingRef.current?.focus();
  }

  return (
    <>
      <h1 ref={headingRef} tabIndex={-1} className="rounded text-3xl font-bold tracking-tight">
        Your lists
      </h1>

      <form
        onSubmit={handleCreate}
        noValidate
        className="rounded-xl border border-border bg-surface p-4 shadow-sm"
      >
        <label htmlFor={`${formId}-name`} className={labelClass}>
          New list
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="flex-1">
            <input
              ref={nameRef}
              id={`${formId}-name`}
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Groceries"
              autoComplete="off"
              aria-required="true"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? errorId : undefined}
              className={fieldClass}
            />
            <FieldError id={errorId} message={nameError} />
          </div>
          <button type="submit" className={primaryButtonClass}>
            Create list
          </button>
        </div>
      </form>

      <SaveErrorBanner message={saveError} onRetry={retry} onDismiss={dismissError} />

      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
        {lists.length === 0 ? (
          <p className="px-4 py-10 text-center text-muted">
            No lists yet. Create your first one above.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {lists.map((list) => (
              <ListRow
                key={list.id}
                list={list}
                href={`${HOME_PATH}/${list.id}`}
                openCountLabel={formatOpenCount(list.openCount)}
                onRename={handleRename}
                onDelete={setDeleting}
              />
            ))}
          </ul>
        )}
      </div>

      {deleting && (
        <ConfirmDialog
          title="Delete list?"
          message={`Are you sure you want to delete "${deleting.name}" and everything in it? This can't be undone.`}
          confirmLabel="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
