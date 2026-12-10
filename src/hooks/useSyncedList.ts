import { useCallback, useState } from "react";

import { ACTION_MESSAGES, type ActionResult } from "@/lib/actionResult";

/** One change to the list: how it looks on screen, and how it is saved. */
export interface Operation<T> {
  /** Applies the change to a list. Pure; must return the same array if nothing changed. */
  apply: (items: readonly T[]) => readonly T[];
  /** Saves the change on the server. */
  save: () => Promise<ActionResult>;
}

interface Failure<T> {
  message: string;
  operation: Operation<T>;
}

export interface SyncedList<T> {
  /** What to show: the saved rows with any unsaved changes on top. */
  items: readonly T[];
  /** Shows a change immediately and saves it in the background. */
  perform: (operation: Operation<T>) => void;
  /** Why the latest change could not be saved, or `null`. */
  saveError: string | null;
  /** Tries the failed change again. */
  retry: () => void;
  dismissError: () => void;
}

/**
 * Keeps a list that lives on the server feeling instant.
 *
 * `serverItems` is what the server rendered. A change is shown straight away
 * and saved in the background:
 * - while it is being saved it sits in `pending` and is replayed on top of the
 *   saved rows;
 * - when the save succeeds it becomes part of the saved rows;
 * - when the save fails it is simply dropped, which rolls the screen back, and
 *   the reason is kept so the user can be told and can try again.
 *
 * Whenever the server sends fresh rows (after a save, or on coming back to the
 * page) they replace the saved rows, but only once nothing is pending so an
 * unsaved change is never wiped out halfway.
 */
export function useSyncedList<T>(serverItems: readonly T[]): SyncedList<T> {
  const [saved, setSaved] = useState(serverItems);
  const [adopted, setAdopted] = useState(serverItems);
  const [pending, setPending] = useState<readonly Operation<T>[]>([]);
  const [failure, setFailure] = useState<Failure<T> | null>(null);

  // Adjusting state while rendering (instead of in an effect) is the React
  // way to follow a prop: the fresh rows are on screen in the same render.
  if (pending.length === 0 && adopted !== serverItems) {
    setAdopted(serverItems);
    setSaved(serverItems);
  }

  const perform = useCallback((operation: Operation<T>) => {
    setFailure(null);
    setPending((current) => [...current, operation]);

    operation
      .save()
      .catch((): ActionResult => ({ ok: false, error: ACTION_MESSAGES.saveFailed }))
      .then((result) => {
        if (result.ok) setSaved((current) => operation.apply(current));
        else setFailure({ message: result.error, operation });
        setPending((current) => current.filter((entry) => entry !== operation));
      });
  }, []);

  const retry = useCallback(() => {
    // A fresh object, so the same change can be pending more than once.
    if (failure) perform({ ...failure.operation });
  }, [failure, perform]);

  const dismissError = useCallback(() => setFailure(null), []);

  const items = pending.reduce((current, operation) => operation.apply(current), saved);

  return { items, perform, saveError: failure?.message ?? null, retry, dismissError };
}
