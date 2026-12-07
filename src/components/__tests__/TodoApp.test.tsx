import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TodoApp } from "@/components/TodoApp";
import { toDateString } from "@/lib/dates";
import { TASKS_STORAGE_KEY } from "@/lib/storage";
import { DUE_DATE_MESSAGES, TITLE_MESSAGES } from "@/lib/validation";
import { makeTask, seedStoredTasks, simulateReload } from "@/test/factories";

/** Titles of the visible tasks, top to bottom, read from each checkbox's label. */
function taskTitles(): string[] {
  return screen
    .queryAllByRole<HTMLInputElement>("checkbox")
    .map((checkbox) => checkbox.labels?.[0]?.textContent ?? "");
}

async function addTask(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.type(screen.getByLabelText("New task"), `${title}{Enter}`);
}

/** Clicks a button inside the open confirmation dialog. */
async function answerDialog(user: ReturnType<typeof userEvent.setup>, button: "Cancel" | "Delete") {
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: button }));
}

function seedThree() {
  seedStoredTasks([
    makeTask({ title: "Buy groceries" }),
    makeTask({ title: "Write report", completed: true }),
    makeTask({ title: "Book the gym" }),
  ]);
}

describe("TodoApp", () => {
  it("starts with an empty state", () => {
    render(<TodoApp />);

    expect(screen.getByText("No tasks yet. Add your first one above.")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("0 tasks left");
    expect(screen.getByRole("button", { name: "Clear completed" })).toBeDisabled();
  });

  it("adds tasks, newest first, and counts what is left", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);

    await addTask(user, "First");
    expect(screen.getByRole("status")).toHaveTextContent("1 task left");

    await addTask(user, "  Second  ");
    expect(taskTitles()).toEqual(["Second", "First"]);
    expect(screen.getByRole("status")).toHaveTextContent("2 tasks left");
  });

  it("does not add an empty task", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);

    await addTask(user, "   ");

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByLabelText("New task")).toHaveAccessibleDescription(
      TITLE_MESSAGES.required,
    );
    expect(window.localStorage.getItem(TASKS_STORAGE_KEY)).toBeNull();
  });

  it("completes a task and updates the count", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    await addTask(user, "Read a book");

    await user.click(screen.getByRole("checkbox", { name: "Read a book" }));

    expect(screen.getByRole("checkbox", { name: "Read a book" })).toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent("0 tasks left");
    expect(screen.getByRole("button", { name: "Clear completed" })).toBeEnabled();
  });

  it("edits a task inline", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    await addTask(user, "Reed a book");

    await user.click(screen.getByRole("button", { name: "Edit task: Reed a book" }));
    const field = screen.getByLabelText("Task");
    await user.clear(field);
    await user.type(field, "Read a book{Enter}");

    expect(taskTitles()).toEqual(["Read a book"]);
  });

  it("deletes a task once confirmed and moves focus to the list heading", async () => {
    const user = userEvent.setup();
    seedThree();
    render(<TodoApp />);

    await user.click(screen.getByRole("button", { name: "Delete task: Buy groceries" }));
    await answerDialog(user, "Delete");

    expect(taskTitles()).toEqual(["Write report", "Book the gym"]);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your tasks" })).toHaveFocus();
  });

  it("filters by status and marks the active filter", async () => {
    const user = userEvent.setup();
    seedThree();
    render(<TodoApp />);
    const filters = within(screen.getByRole("group", { name: "Filter tasks" }));

    expect(filters.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");

    await user.click(filters.getByRole("button", { name: "Active" }));
    expect(taskTitles()).toEqual(["Buy groceries", "Book the gym"]);
    expect(filters.getByRole("button", { name: "Active" })).toHaveAttribute("aria-pressed", "true");
    expect(filters.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");

    await user.click(filters.getByRole("button", { name: "Completed" }));
    expect(taskTitles()).toEqual(["Write report"]);

    await user.click(filters.getByRole("button", { name: "All" }));
    expect(taskTitles()).toHaveLength(3);
  });

  it("keeps counting all active tasks while a filter is on", async () => {
    const user = userEvent.setup();
    seedThree();
    render(<TodoApp />);

    await user.click(screen.getByRole("button", { name: "Completed" }));

    expect(screen.getByRole("status")).toHaveTextContent("2 tasks left");
  });

  it("searches by title, ignoring case", async () => {
    const user = userEvent.setup();
    seedThree();
    render(<TodoApp />);

    await user.type(screen.getByRole("searchbox", { name: "Search tasks" }), "GYM");

    expect(taskTitles()).toEqual(["Book the gym"]);
  });

  it("says so when nothing matches the search", async () => {
    const user = userEvent.setup();
    seedThree();
    render(<TodoApp />);

    await user.type(screen.getByRole("searchbox", { name: "Search tasks" }), "zzz");

    expect(screen.getByText("No tasks match your filter or search.")).toBeInTheDocument();
    expect(screen.queryByText(/No tasks yet/)).not.toBeInTheDocument();
  });

  it("clears only the completed tasks once confirmed", async () => {
    const user = userEvent.setup();
    seedThree();
    render(<TodoApp />);

    await user.click(screen.getByRole("button", { name: "Clear completed" }));
    await answerDialog(user, "Delete");

    expect(taskTitles()).toEqual(["Buy groceries", "Book the gym"]);
    expect(screen.getByRole("button", { name: "Clear completed" })).toBeDisabled();
    expect(screen.getByRole("heading", { name: "Your tasks" })).toHaveFocus();
  });

  it("shows tasks saved on an earlier visit", () => {
    seedThree();
    render(<TodoApp />);

    expect(taskTitles()).toEqual(["Buy groceries", "Write report", "Book the gym"]);
    expect(screen.getByRole("checkbox", { name: "Write report" })).toBeChecked();
  });

  it("keeps tasks and their state after a page reload", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<TodoApp />);
    await addTask(user, "Survive a refresh");
    await user.click(screen.getByRole("checkbox", { name: "Survive a refresh" }));

    unmount();
    simulateReload();
    render(<TodoApp />);

    expect(screen.getByRole("checkbox", { name: "Survive a refresh" })).toBeChecked();
  });

  it("starts empty instead of crashing when stored data is corrupt", () => {
    window.localStorage.setItem(TASKS_STORAGE_KEY, "{{{ not json");
    simulateReload();

    render(<TodoApp />);

    expect(screen.getByText("No tasks yet. Add your first one above.")).toBeInTheDocument();
  });

  it("loads the valid tasks and skips the broken ones", () => {
    window.localStorage.setItem(
      TASKS_STORAGE_KEY,
      JSON.stringify([
        makeTask({ title: "Good one" }),
        { id: 42, title: "Wrong id type" },
        "not a task",
        { ...makeTask({ title: "Odd priority" }), priority: "urgent" },
        makeTask({ title: "Bad date", dueDate: "2026-99-99" }),
      ]),
    );
    simulateReload();

    render(<TodoApp />);

    expect(taskTitles()).toEqual(["Good one", "Odd priority"]);
    const repaired = screen.getByRole("checkbox", { name: "Odd priority" }).closest("li")!;
    expect(within(repaired).getByText("Medium")).toBeInTheDocument();
  });

  it("can be used with the keyboard alone", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);

    await user.tab();
    expect(screen.getByLabelText("New task")).toHaveFocus();
    await user.keyboard("Keyboard task{Enter}");

    const checkbox = screen.getByRole("checkbox", { name: "Keyboard task" });
    checkbox.focus();
    await user.keyboard(" ");
    expect(checkbox).toBeChecked();

    await user.tab();
    expect(screen.getByRole("button", { name: "Edit task: Keyboard task" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByLabelText("Task")).toHaveFocus();
    await user.keyboard("{Escape}");

    await user.tab();
    expect(screen.getByRole("button", { name: "Delete task: Keyboard task" })).toHaveFocus();
    await user.keyboard("{Enter}");

    // The confirmation opens on Cancel; Tab reaches Delete.
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});

describe("TodoApp validation", () => {
  const newTask = () => screen.getByLabelText("New task");

  it("shows an error for an empty task and clears it when fixed", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);

    await user.click(screen.getByRole("button", { name: "Add task" }));
    expect(newTask()).toBeInvalid();
    expect(newTask()).toHaveAccessibleDescription(TITLE_MESSAGES.required);
    expect(newTask()).toHaveFocus();

    await user.type(newTask(), "Now it has text");
    expect(newTask()).toBeValid();
    expect(screen.queryByText(TITLE_MESSAGES.required)).not.toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(taskTitles()).toEqual(["Now it has text"]);
  });

  it("shows an error for a duplicate of an active task", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    await addTask(user, "Buy milk");

    await addTask(user, "  BUY   milk ");

    expect(taskTitles()).toEqual(["Buy milk"]);
    expect(newTask()).toHaveAccessibleDescription(TITLE_MESSAGES.duplicate);
  });

  it("allows the same text again once the first task is completed", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    await addTask(user, "Buy milk");
    await user.click(screen.getByRole("checkbox", { name: "Buy milk" }));

    await addTask(user, "Buy milk");

    expect(taskTitles()).toEqual(["Buy milk", "Buy milk"]);
  });

  it("clears a duplicate error when the other task is completed", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    await addTask(user, "Buy milk");
    await addTask(user, "Buy milk");
    expect(newTask()).toBeInvalid();

    await user.click(screen.getByRole("checkbox", { name: "Buy milk" }));

    expect(newTask()).toBeValid();
  });

  it("stores titles with repeated spaces collapsed", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);

    await addTask(user, "Plan    the     trip");

    expect(taskTitles()).toEqual(["Plan the trip"]);
  });

  it("refuses to rename a task to match another active task", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    await addTask(user, "First");
    await addTask(user, "Second");

    await user.click(screen.getByRole("button", { name: "Edit task: Second" }));
    const field = screen.getByLabelText("Task");
    await user.clear(field);
    await user.type(field, "first{Enter}");

    expect(field).toHaveAccessibleDescription(TITLE_MESSAGES.duplicate);
    expect(field).toHaveFocus();
  });

  describe("with a fixed date", () => {
    const now = new Date(2026, 2, 10, 12, 0);
    const today = toDateString(now);
    const yesterday = toDateString(new Date(2026, 2, 9));

    function freezeDate() {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(now);
    }

    afterEach(() => {
      vi.useRealTimers();
    });

    it("shows an error for a due date in the past and clears it when fixed", async () => {
      freezeDate();
      const user = userEvent.setup();
      render(<TodoApp />);
      const dueDate = screen.getByLabelText(/due date/i);

      await user.type(newTask(), "Post the letter");
      fireEvent.change(dueDate, { target: { value: yesterday } });
      await user.click(screen.getByRole("button", { name: "Add task" }));

      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      expect(dueDate).toBeInvalid();
      expect(dueDate).toHaveAccessibleDescription(DUE_DATE_MESSAGES.past);
      expect(dueDate).toHaveFocus();

      fireEvent.change(dueDate, { target: { value: today } });
      expect(dueDate).toBeValid();
      expect(screen.queryByText(DUE_DATE_MESSAGES.past)).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Add task" }));
      expect(taskTitles()).toEqual(["Post the letter"]);
    });

    it("shows a saved task with a past date as overdue and still lets it be edited", async () => {
      freezeDate();
      const user = userEvent.setup();
      seedStoredTasks([makeTask({ title: "Renew passport", dueDate: "2026-01-20" })]);
      render(<TodoApp />);

      expect(screen.getByText(/Overdue/)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Edit task: Renew passport" }));
      const field = screen.getByLabelText("Task");
      await user.clear(field);
      await user.type(field, "Renew passport today{Enter}");

      expect(taskTitles()).toEqual(["Renew passport today"]);
      expect(screen.getByText(/Overdue/)).toBeInTheDocument();
    });
  });
});

describe("TodoApp when saving fails", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a friendly message, keeps the task and recovers on retry", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    expect(screen.queryByText(/couldn't be saved/)).not.toBeInTheDocument();

    const broken = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    await addTask(user, "Unsaved task");

    expect(taskTitles()).toEqual(["Unsaved task"]);
    const message = screen.getByText("Your changes couldn't be saved");
    expect(message).toBeInTheDocument();
    expect(message.closest("[aria-live]")).toHaveAttribute("aria-live", "assertive");

    broken.mockRestore();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(screen.queryByText("Your changes couldn't be saved")).not.toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(TASKS_STORAGE_KEY)!)).toHaveLength(1);
  });
});

describe("TodoApp delete confirmation", () => {
  const deleteGroceries = () => screen.getByRole("button", { name: "Delete task: Buy groceries" });

  async function openDeleteDialog() {
    const user = userEvent.setup();
    seedThree();
    render(<TodoApp />);
    await user.click(deleteGroceries());
    return { user, dialog: screen.getByRole("alertdialog") };
  }

  it("asks before deleting, naming the task", async () => {
    const { dialog } = await openDeleteDialog();

    expect(dialog).toHaveAccessibleName("Delete task?");
    expect(dialog).toHaveAccessibleDescription(
      'Are you sure you want to delete "Buy groceries"? This can\'t be undone.',
    );
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(taskTitles()).toHaveLength(3);
  });

  it("keeps the task when Cancel is chosen and returns focus to the delete button", async () => {
    const { user } = await openDeleteDialog();

    await answerDialog(user, "Cancel");

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(taskTitles()).toEqual(["Buy groceries", "Write report", "Book the gym"]);
    expect(deleteGroceries()).toHaveFocus();
  });

  it("removes only that task when Delete is chosen", async () => {
    const { user } = await openDeleteDialog();

    await answerDialog(user, "Delete");

    expect(taskTitles()).toEqual(["Write report", "Book the gym"]);
    expect(JSON.parse(window.localStorage.getItem(TASKS_STORAGE_KEY)!)).toHaveLength(2);
  });

  it("keeps the task when Escape is pressed", async () => {
    const { user } = await openDeleteDialog();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(taskTitles()).toHaveLength(3);
    expect(deleteGroceries()).toHaveFocus();
  });

  it("keeps the task when Enter is pressed by accident", async () => {
    const { user } = await openDeleteDialog();

    await user.keyboard("{Enter}");

    expect(taskTitles()).toHaveLength(3);
  });

  it("keeps the task when the backdrop is clicked", async () => {
    const { user } = await openDeleteDialog();

    await user.click(screen.getByTestId("dialog-backdrop"));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(taskTitles()).toHaveLength(3);
  });
});

describe("TodoApp clear completed confirmation", () => {
  const clearButton = () => screen.getByRole("button", { name: "Clear completed" });

  function seedWithCompleted(completed: number) {
    seedStoredTasks([
      makeTask({ title: "Still to do" }),
      ...Array.from({ length: completed }, (_, index) =>
        makeTask({ title: `Done ${index + 1}`, completed: true }),
      ),
    ]);
  }

  it("is disabled when there is nothing to clear", () => {
    seedStoredTasks([makeTask({ title: "Still to do" })]);
    render(<TodoApp />);
    expect(clearButton()).toBeDisabled();
  });

  it("asks with the real number of completed tasks", async () => {
    const user = userEvent.setup();
    seedWithCompleted(3);
    render(<TodoApp />);

    await user.click(clearButton());

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAccessibleName("Delete 3 completed tasks?");
    expect(dialog).toHaveAccessibleDescription("This can't be undone.");
    expect(taskTitles()).toHaveLength(4);
  });

  it("uses the singular for one completed task", async () => {
    const user = userEvent.setup();
    seedWithCompleted(1);
    render(<TodoApp />);

    await user.click(clearButton());

    expect(screen.getByRole("alertdialog")).toHaveAccessibleName("Delete 1 completed task?");
  });

  it("counts every completed task, even ones hidden by a filter", async () => {
    const user = userEvent.setup();
    seedWithCompleted(2);
    render(<TodoApp />);
    await user.click(screen.getByRole("button", { name: "Active" }));

    await user.click(clearButton());

    expect(screen.getByRole("alertdialog")).toHaveAccessibleName("Delete 2 completed tasks?");
  });

  it("keeps everything when Cancel is chosen and returns focus to the button", async () => {
    const user = userEvent.setup();
    seedWithCompleted(3);
    render(<TodoApp />);

    await user.click(clearButton());
    await answerDialog(user, "Cancel");

    expect(taskTitles()).toHaveLength(4);
    expect(clearButton()).toBeEnabled();
    expect(clearButton()).toHaveFocus();
  });

  it("keeps everything when Escape is pressed", async () => {
    const user = userEvent.setup();
    seedWithCompleted(3);
    render(<TodoApp />);

    await user.click(clearButton());
    await user.keyboard("{Escape}");

    expect(taskTitles()).toHaveLength(4);
  });

  it("removes the completed tasks when Delete is chosen, then disables the button", async () => {
    const user = userEvent.setup();
    seedWithCompleted(3);
    render(<TodoApp />);

    await user.click(clearButton());
    await answerDialog(user, "Delete");

    expect(taskTitles()).toEqual(["Still to do"]);
    expect(clearButton()).toBeDisabled();
    expect(screen.getByRole("heading", { name: "Your tasks" })).toHaveFocus();
  });
});
