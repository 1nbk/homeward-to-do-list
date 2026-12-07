import { useSyncExternalStore } from "react";

import {
  getSaveFailedServerSnapshot,
  getSaveFailedSnapshot,
  getServerSnapshot,
  getSnapshot,
  subscribe,
  taskActions,
} from "@/lib/taskStore";
import type { Task } from "@/lib/types";

/**
 * The saved task list. It is empty on the server and during hydration, and
 * switches to the contents of `localStorage` straight after.
 */
export function useTasks(): readonly Task[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** True while the latest change could not be written to `localStorage`. */
export function useSaveFailed(): boolean {
  return useSyncExternalStore(
    subscribe,
    getSaveFailedSnapshot,
    getSaveFailedServerSnapshot,
  );
}

export { taskActions };
