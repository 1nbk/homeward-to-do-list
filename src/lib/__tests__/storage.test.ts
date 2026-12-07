import { afterEach, describe, expect, it, vi } from "vitest";

import { loadTasks, saveTasks, TASKS_STORAGE_KEY } from "@/lib/storage";
import { makeTask } from "@/test/factories";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("loadTasks and saveTasks", () => {
  it("round-trips tasks through localStorage", () => {
    const tasks = [makeTask({ dueDate: "2026-07-04" }), makeTask({ completed: true })];

    expect(saveTasks(tasks)).toBe(true);
    expect(window.localStorage.getItem(TASKS_STORAGE_KEY)).toBe(JSON.stringify(tasks));
    expect(loadTasks()).toEqual(tasks);
  });

  it("loads an empty list when nothing has been saved", () => {
    expect(loadTasks()).toEqual([]);
  });

  it("loads an empty list when the stored value is corrupt", () => {
    window.localStorage.setItem(TASKS_STORAGE_KEY, "<<<corrupt>>>");
    expect(loadTasks()).toEqual([]);
  });

  it("loads the valid tasks and skips the invalid ones", () => {
    const good = makeTask({ title: "Still good" });
    window.localStorage.setItem(
      TASKS_STORAGE_KEY,
      JSON.stringify([{ nonsense: true }, good, { ...makeTask(), completed: "maybe" }]),
    );
    expect(loadTasks()).toEqual([good]);
  });

  it("does not throw when reading from storage fails", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(loadTasks()).toEqual([]);
  });

  it("reports failure instead of throwing when storage is full", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(saveTasks([makeTask()])).toBe(false);
  });
});
