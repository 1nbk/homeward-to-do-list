import { afterEach, describe, expect, it, vi } from "vitest";

import { TASKS_STORAGE_KEY } from "@/lib/storage";
import {
  getSaveFailedServerSnapshot,
  getSaveFailedSnapshot,
  getServerSnapshot,
  getSnapshot,
  refreshTasksFromStorage,
  subscribe,
  taskActions,
} from "@/lib/taskStore";
import { makeTask, seedStoredTasks } from "@/test/factories";

function storedTasks(): unknown {
  return JSON.parse(window.localStorage.getItem(TASKS_STORAGE_KEY) ?? "null");
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("snapshots", () => {
  it("serves an empty, stable list to the server", () => {
    seedStoredTasks([makeTask()]);
    expect(getServerSnapshot()).toEqual([]);
    expect(getServerSnapshot()).toBe(getServerSnapshot());
  });

  it("reads saved tasks on the client", () => {
    const saved = [makeTask({ title: "From last visit" })];
    seedStoredTasks(saved);
    expect(getSnapshot()).toEqual(saved);
  });

  it("returns the same reference until something changes", () => {
    seedStoredTasks([makeTask()]);
    const before = getSnapshot();
    expect(getSnapshot()).toBe(before);

    taskActions.toggle("unknown-id");
    expect(getSnapshot()).toBe(before);

    taskActions.add({ title: "New" });
    expect(getSnapshot()).not.toBe(before);
  });
});

describe("taskActions", () => {
  it("adds a trimmed task, saves it and notifies subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);

    expect(taskActions.add({ title: "  Call mum  ", priority: "high" })).toBe(true);

    expect(getSnapshot()).toHaveLength(1);
    expect(getSnapshot()[0]).toMatchObject({
      title: "Call mum",
      priority: "high",
      completed: false,
    });
    expect(storedTasks()).toEqual(getSnapshot());
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("gives every task its own id", () => {
    taskActions.add({ title: "One" });
    taskActions.add({ title: "Two" });
    const [second, first] = getSnapshot();
    expect(first.id).not.toBe(second.id);
  });

  it("refuses an empty task without saving or notifying", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);

    expect(taskActions.add({ title: "   " })).toBe(false);

    expect(getSnapshot()).toEqual([]);
    expect(window.localStorage.getItem(TASKS_STORAGE_KEY)).toBeNull();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("updates, toggles, removes and clears, saving each time", () => {
    const a = makeTask({ title: "A" });
    const b = makeTask({ title: "B" });
    seedStoredTasks([a, b]);

    taskActions.update(a.id, { title: "A2", dueDate: "2026-09-01" });
    expect(getSnapshot()[0]).toMatchObject({ title: "A2", dueDate: "2026-09-01" });

    taskActions.toggle(b.id);
    expect(getSnapshot()[1].completed).toBe(true);
    expect(storedTasks()).toEqual(getSnapshot());

    taskActions.clearCompleted();
    expect(getSnapshot().map((task) => task.id)).toEqual([a.id]);

    taskActions.remove(a.id);
    expect(getSnapshot()).toEqual([]);
    expect(storedTasks()).toEqual([]);
  });

  it("stores a cleaned-up title", () => {
    taskActions.add({ title: "  Lots    of   space  " });
    expect(getSnapshot()[0].title).toBe("Lots of space");
  });
});

describe("when saving fails", () => {
  function breakStorage() {
    return vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
  }

  it("starts without a save error", () => {
    expect(getSaveFailedSnapshot()).toBe(false);
    expect(getSaveFailedServerSnapshot()).toBe(false);
  });

  it("keeps the change in memory and flags the failure", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    breakStorage();

    expect(() => taskActions.add({ title: "Still here" })).not.toThrow();

    expect(getSnapshot()[0].title).toBe("Still here");
    expect(getSaveFailedSnapshot()).toBe(true);
    expect(listener).toHaveBeenCalled();
    unsubscribe();
  });

  it("clears the flag when a later save works", () => {
    const broken = breakStorage();
    taskActions.add({ title: "First" });
    expect(getSaveFailedSnapshot()).toBe(true);

    broken.mockRestore();
    taskActions.add({ title: "Second" });

    expect(getSaveFailedSnapshot()).toBe(false);
    expect(storedTasks()).toEqual(getSnapshot());
  });

  it("retrySave writes the current tasks once storage works again", () => {
    const broken = breakStorage();
    taskActions.add({ title: "Unsaved" });
    taskActions.retrySave();
    expect(getSaveFailedSnapshot()).toBe(true);

    broken.mockRestore();
    taskActions.retrySave();

    expect(getSaveFailedSnapshot()).toBe(false);
    expect(storedTasks()).toEqual(getSnapshot());
  });
});

describe("subscriptions", () => {
  it("stops notifying after unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    unsubscribe();

    taskActions.add({ title: "Quiet" });
    expect(listener).not.toHaveBeenCalled();
  });

  it("picks up changes made in another tab", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    const fromOtherTab = [makeTask({ title: "Added elsewhere" })];

    window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(fromOtherTab));
    window.dispatchEvent(new StorageEvent("storage", { key: TASKS_STORAGE_KEY }));

    expect(getSnapshot()).toEqual(fromOtherTab);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("ignores storage events for other keys", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);

    window.dispatchEvent(new StorageEvent("storage", { key: "something-else" }));

    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("re-reads storage on refresh", () => {
    taskActions.add({ title: "Saved" });
    window.localStorage.clear();
    refreshTasksFromStorage();
    expect(getSnapshot()).toEqual([]);
  });
});
