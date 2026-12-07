import { describe, expect, it } from "vitest";

import {
  addTask,
  clearCompleted,
  countActive,
  countCompleted,
  createTask,
  deleteTask,
  filterTasks,
  formatCompletedCount,
  formatRemaining,
  hasCompleted,
  isOverdue,
  toggleTask,
  updateTask,
} from "@/lib/tasks";
import { makeTask } from "@/test/factories";

const NOW = new Date("2026-03-10T09:30:00.000Z");

describe("createTask", () => {
  it("builds an active task with defaults", () => {
    expect(createTask({ title: "Write tests" }, "id-1", NOW)).toEqual({
      id: "id-1",
      title: "Write tests",
      completed: false,
      priority: "medium",
      dueDate: null,
      createdAt: "2026-03-10T09:30:00.000Z",
    });
  });

  it("trims the title and keeps the due date and priority", () => {
    const task = createTask(
      { title: "  Ship it  ", priority: "high", dueDate: "2026-03-12" },
      "id-2",
      NOW,
    );
    expect(task).toMatchObject({
      title: "Ship it",
      priority: "high",
      dueDate: "2026-03-12",
    });
  });

  it("returns null for an empty title", () => {
    expect(createTask({ title: "   " }, "id-3", NOW)).toBeNull();
  });

  it("collapses repeated spaces in the title", () => {
    expect(createTask({ title: "Ship    it   now" }, "id-5", NOW)?.title).toBe("Ship it now");
  });

  it("returns null for a title over 200 characters", () => {
    expect(createTask({ title: "a".repeat(201) }, "id-6", NOW)).toBeNull();
    expect(createTask({ title: "a".repeat(200) }, "id-7", NOW)).not.toBeNull();
  });

  it("falls back to medium for an unknown priority", () => {
    const draft = { title: "x", priority: "urgent" } as unknown as Parameters<typeof createTask>[0];
    expect(createTask(draft, "id-8", NOW)?.priority).toBe("medium");
  });

  it("drops an invalid due date", () => {
    expect(createTask({ title: "x", dueDate: "not-a-date" }, "id-4", NOW)?.dueDate).toBeNull();
  });
});

describe("addTask", () => {
  it("puts the new task first without mutating the input", () => {
    const existing = [makeTask()];
    const snapshot = [...existing];
    const added = makeTask();

    expect(addTask(existing, added)).toEqual([added, ...snapshot]);
    expect(existing).toEqual(snapshot);
  });
});

describe("updateTask", () => {
  it("changes only the targeted task", () => {
    const first = makeTask({ title: "First" });
    const second = makeTask({ title: "Second" });

    const result = updateTask([first, second], second.id, {
      title: "  Second, edited ",
      priority: "low",
      dueDate: "2026-05-01",
    });

    expect(result[0]).toBe(first);
    expect(result[1]).toEqual({
      ...second,
      title: "Second, edited",
      priority: "low",
      dueDate: "2026-05-01",
    });
  });

  it("does not mutate the original task", () => {
    const task = makeTask({ title: "Original" });
    updateTask([task], task.id, { title: "Changed" });
    expect(task.title).toBe("Original");
  });

  it("can clear a due date", () => {
    const task = makeTask({ dueDate: "2026-05-01" });
    expect(updateTask([task], task.id, { dueDate: null })[0].dueDate).toBeNull();
  });

  it("leaves untouched fields alone", () => {
    const task = makeTask({ priority: "high", dueDate: "2026-05-01" });
    const [updated] = updateTask([task], task.id, { title: "Renamed" });
    expect(updated).toMatchObject({ priority: "high", dueDate: "2026-05-01" });
  });

  it("returns the same list when the new title is empty", () => {
    const tasks = [makeTask()];
    expect(updateTask(tasks, tasks[0].id, { title: "   ", priority: "high" })).toBe(tasks);
  });

  it("returns the same list when the new title is too long", () => {
    const tasks = [makeTask()];
    expect(updateTask(tasks, tasks[0].id, { title: "a".repeat(201) })).toBe(tasks);
  });

  it("keeps a past due date, so an overdue task can still be edited", () => {
    const task = makeTask({ dueDate: "2001-01-01" });
    const [updated] = updateTask([task], task.id, { title: "Renamed", dueDate: "2001-01-01" });
    expect(updated).toMatchObject({ title: "Renamed", dueDate: "2001-01-01" });
  });

  it("returns the same list for an unknown id", () => {
    const tasks = [makeTask()];
    expect(updateTask(tasks, "missing", { title: "x" })).toBe(tasks);
  });
});

describe("toggleTask", () => {
  it("completes an active task and reactivates a completed one", () => {
    const task = makeTask();
    const once = toggleTask([task], task.id);
    expect(once[0].completed).toBe(true);
    expect(toggleTask(once, task.id)[0].completed).toBe(false);
  });

  it("does not mutate the input", () => {
    const task = makeTask();
    toggleTask([task], task.id);
    expect(task.completed).toBe(false);
  });

  it("returns the same list for an unknown id", () => {
    const tasks = [makeTask()];
    expect(toggleTask(tasks, "missing")).toBe(tasks);
  });
});

describe("deleteTask", () => {
  it("removes only the targeted task", () => {
    const keep = makeTask();
    const remove = makeTask();
    expect(deleteTask([keep, remove], remove.id)).toEqual([keep]);
  });

  it("returns the same list for an unknown id", () => {
    const tasks = [makeTask()];
    expect(deleteTask(tasks, "missing")).toBe(tasks);
  });
});

describe("clearCompleted", () => {
  it("removes completed tasks and keeps active ones in order", () => {
    const a = makeTask();
    const b = makeTask({ completed: true });
    const c = makeTask();
    expect(clearCompleted([a, b, c])).toEqual([a, c]);
  });

  it("returns the same list when nothing is completed", () => {
    const tasks = [makeTask(), makeTask()];
    expect(clearCompleted(tasks)).toBe(tasks);
  });
});

describe("filterTasks", () => {
  const groceries = makeTask({ title: "Buy groceries" });
  const report = makeTask({ title: "Write report", completed: true });
  const gym = makeTask({ title: "Go to the GYM" });
  const tasks = [groceries, report, gym];

  it("shows everything for 'all'", () => {
    expect(filterTasks(tasks, "all")).toEqual(tasks);
  });

  it("shows only unfinished tasks for 'active'", () => {
    expect(filterTasks(tasks, "active")).toEqual([groceries, gym]);
  });

  it("shows only finished tasks for 'completed'", () => {
    expect(filterTasks(tasks, "completed")).toEqual([report]);
  });

  it("searches titles without caring about case", () => {
    expect(filterTasks(tasks, "all", "gym")).toEqual([gym]);
    expect(filterTasks(tasks, "all", "BUY")).toEqual([groceries]);
  });

  it("ignores whitespace around the query", () => {
    expect(filterTasks(tasks, "all", "  report  ")).toEqual([report]);
    expect(filterTasks(tasks, "all", "   ")).toEqual(tasks);
  });

  it("combines the status filter with the search", () => {
    expect(filterTasks(tasks, "active", "report")).toEqual([]);
    expect(filterTasks(tasks, "completed", "report")).toEqual([report]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterTasks(tasks, "all", "zzz")).toEqual([]);
  });
});

describe("countActive and hasCompleted", () => {
  it("handle an empty list", () => {
    expect(countActive([])).toBe(0);
    expect(hasCompleted([])).toBe(false);
  });

  it("count only unfinished tasks", () => {
    const tasks = [makeTask(), makeTask({ completed: true }), makeTask()];
    expect(countActive(tasks)).toBe(2);
    expect(hasCompleted(tasks)).toBe(true);
  });
});

describe("countCompleted", () => {
  it("counts only finished tasks", () => {
    expect(countCompleted([])).toBe(0);
    expect(
      countCompleted([makeTask({ completed: true }), makeTask(), makeTask({ completed: true })]),
    ).toBe(2);
  });
});

describe("formatCompletedCount", () => {
  it("uses the singular for exactly one", () => {
    expect(formatCompletedCount(1)).toBe("1 completed task");
  });

  it("uses the plural otherwise", () => {
    expect(formatCompletedCount(3)).toBe("3 completed tasks");
  });
});

describe("formatRemaining", () => {
  it("uses the singular for exactly one", () => {
    expect(formatRemaining(1)).toBe("1 task left");
  });

  it("uses the plural otherwise", () => {
    expect(formatRemaining(0)).toBe("0 tasks left");
    expect(formatRemaining(5)).toBe("5 tasks left");
  });
});

describe("isOverdue", () => {
  const today = "2026-03-10";

  it("is true when the due date has passed", () => {
    expect(isOverdue(makeTask({ dueDate: "2026-03-09" }), today)).toBe(true);
  });

  it("is false on the due date itself and before it", () => {
    expect(isOverdue(makeTask({ dueDate: "2026-03-10" }), today)).toBe(false);
    expect(isOverdue(makeTask({ dueDate: "2026-03-11" }), today)).toBe(false);
  });

  it("is false for completed tasks", () => {
    expect(isOverdue(makeTask({ dueDate: "2026-03-01", completed: true }), today)).toBe(false);
  });

  it("is false without a due date or without today's date", () => {
    expect(isOverdue(makeTask(), today)).toBe(false);
    expect(isOverdue(makeTask({ dueDate: "2026-03-01" }), null)).toBe(false);
  });
});
