import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TaskItem } from "@/components/TaskItem";
import type { Task } from "@/lib/types";
import { DUE_DATE_MESSAGES, TITLE_MESSAGES } from "@/lib/validation";
import { makeTask } from "@/test/factories";

const TODAY = "2026-03-10";

function setup(
  task: Task = makeTask({ id: "t1", title: "Walk the dog" }),
  others: readonly Task[] = [],
) {
  const handlers = {
    onToggle: vi.fn(),
    onUpdate: vi.fn(),
    onDelete: vi.fn(),
  };
  render(
    <ul>
      <TaskItem task={task} allTasks={[task, ...others]} today={TODAY} {...handlers} />
    </ul>,
  );
  return { ...handlers, task, user: userEvent.setup() };
}

function startEditing(user: ReturnType<typeof userEvent.setup>, title: string) {
  return user.click(screen.getByRole("button", { name: `Edit item: ${title}` }));
}

describe("TaskItem (read view)", () => {
  it("shows the title as the label of its checkbox", () => {
    setup();
    expect(screen.getByRole("checkbox", { name: "Walk the dog" })).not.toBeChecked();
  });

  it("shows completed tasks as checked", () => {
    setup(makeTask({ title: "Done already", completed: true }));
    expect(screen.getByRole("checkbox", { name: "Done already" })).toBeChecked();
  });

  it("shows the priority in words", () => {
    setup(makeTask({ priority: "high" }));
    expect(screen.getByText("High")).toBeInTheDocument();
  });

  it("shows the due date in a <time> element", () => {
    setup(makeTask({ dueDate: "2026-03-20" }));
    const time = screen.getByText((_, element) => element?.tagName === "TIME");
    expect(time).toHaveAttribute("datetime", "2026-03-20");
    expect(screen.getByText(/^Due/)).toBeInTheDocument();
  });

  it("flags an overdue task in text, not only colour", () => {
    setup(makeTask({ dueDate: "2026-03-01" }));
    expect(screen.getByText(/Overdue/)).toBeInTheDocument();
  });

  it("does not flag a completed task as overdue", () => {
    setup(makeTask({ dueDate: "2026-03-01", completed: true }));
    expect(screen.queryByText(/Overdue/)).not.toBeInTheDocument();
  });

  it("toggles when the checkbox is clicked", async () => {
    const { user, onToggle } = setup();
    await user.click(screen.getByRole("checkbox", { name: "Walk the dog" }));
    expect(onToggle).toHaveBeenCalledExactlyOnceWith("t1");
  });

  it("deletes from the delete button", async () => {
    const { user, onDelete } = setup();
    await user.click(screen.getByRole("button", { name: "Delete item: Walk the dog" }));
    expect(onDelete).toHaveBeenCalledExactlyOnceWith("t1");
  });
});

describe("TaskItem (inline editing)", () => {
  it("opens an editor with the current values and focuses the title", async () => {
    const { user } = setup(
      makeTask({ title: "Walk the dog", priority: "low", dueDate: "2026-04-02" }),
    );

    await startEditing(user, "Walk the dog");

    const form = screen.getByRole("form", { name: "Edit item: Walk the dog" });
    expect(within(form).getByLabelText("Item")).toHaveValue("Walk the dog");
    expect(within(form).getByLabelText("Item")).toHaveFocus();
    expect(within(form).getByLabelText("Due date")).toHaveValue("2026-04-02");
    expect(within(form).getByLabelText("Priority")).toHaveValue("low");
  });

  it("saves with Enter", async () => {
    const { user, onUpdate } = setup();

    await startEditing(user, "Walk the dog");
    const title = screen.getByLabelText("Item");
    await user.clear(title);
    await user.type(title, "Walk the cat{Enter}");

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith("t1", {
      title: "Walk the cat",
      priority: "medium",
      dueDate: null,
    });
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("saves the due date and priority from the Save button", async () => {
    const { user, onUpdate } = setup();

    await startEditing(user, "Walk the dog");
    fireEvent.change(screen.getByLabelText("Due date"), {
      target: { value: "2026-05-05" },
    });
    await user.selectOptions(screen.getByLabelText("Priority"), "high");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith("t1", {
      title: "Walk the dog",
      priority: "high",
      dueDate: "2026-05-05",
    });
  });

  it("cancels with Escape and returns focus to the edit button", async () => {
    const { user, onUpdate } = setup();

    await startEditing(user, "Walk the dog");
    await user.type(screen.getByLabelText("Item"), " and the cat{Escape}");

    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByRole("checkbox", { name: "Walk the dog" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit item: Walk the dog" })).toHaveFocus();
  });

  it("cancels from the Cancel button", async () => {
    const { user, onUpdate } = setup();

    await startEditing(user, "Walk the dog");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("refuses to save an empty title and stays in the editor", async () => {
    const { user, onUpdate } = setup();

    await startEditing(user, "Walk the dog");
    const title = screen.getByLabelText("Item");
    await user.clear(title);
    await user.type(title, "   {Enter}");

    expect(onUpdate).not.toHaveBeenCalled();
    expect(title).toBeInvalid();
    expect(title).toHaveAccessibleDescription(TITLE_MESSAGES.required);
    expect(title).toHaveFocus();
  });

  it("clears the error once the title is fixed", async () => {
    const { user } = setup();

    await startEditing(user, "Walk the dog");
    const title = screen.getByLabelText("Item");
    await user.clear(title);
    await user.keyboard("{Enter}");
    expect(title).toBeInvalid();

    await user.type(title, "W");
    expect(title).toBeValid();
    expect(screen.queryByText(TITLE_MESSAGES.required)).not.toBeInTheDocument();
  });

  it("collapses repeated spaces when saving", async () => {
    const { user, onUpdate } = setup();

    await startEditing(user, "Walk the dog");
    const title = screen.getByLabelText("Item");
    await user.clear(title);
    await user.type(title, "Walk    the   cat{Enter}");

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(
      "t1",
      expect.objectContaining({ title: "Walk the cat" }),
    );
  });

  it("can be saved without changing its own title", async () => {
    const { user, onUpdate } = setup();

    await startEditing(user, "Walk the dog");
    await user.selectOptions(screen.getByLabelText("Priority"), "low");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onUpdate).toHaveBeenCalledOnce();
  });

  it("refuses a title that another active task already has", async () => {
    const { user, onUpdate } = setup(undefined, [makeTask({ title: "Feed the cat" })]);

    await startEditing(user, "Walk the dog");
    const title = screen.getByLabelText("Item");
    await user.clear(title);
    await user.type(title, "feed the CAT{Enter}");

    expect(onUpdate).not.toHaveBeenCalled();
    expect(title).toHaveAccessibleDescription(TITLE_MESSAGES.duplicate);
    expect(title).toHaveFocus();
  });

  it("refuses more than 200 characters", async () => {
    const { user, onUpdate } = setup();

    await startEditing(user, "Walk the dog");
    const title = screen.getByLabelText("Item");
    fireEvent.change(title, { target: { value: "a".repeat(201) } });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByText(TITLE_MESSAGES.tooLong)).toBeInTheDocument();
    expect(screen.getByText(/201 \/ 200/)).toBeInTheDocument();
  });

  it("refuses a new due date in the past and focuses the date field", async () => {
    const { user, onUpdate } = setup();

    await startEditing(user, "Walk the dog");
    const dueDate = screen.getByLabelText("Due date");
    fireEvent.change(dueDate, { target: { value: "2026-03-09" } });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onUpdate).not.toHaveBeenCalled();
    expect(dueDate).toBeInvalid();
    expect(dueDate).toHaveAccessibleDescription(DUE_DATE_MESSAGES.past);
    expect(dueDate).toHaveFocus();

    fireEvent.change(dueDate, { target: { value: TODAY } });
    expect(dueDate).toBeValid();
  });
});

describe("TaskItem (editing an overdue task)", () => {
  const overdue = () => makeTask({ id: "late", title: "Renew passport", dueDate: "2026-02-01" });

  it("explains that the date is overdue instead of showing an error", async () => {
    const { user } = setup(overdue());

    await startEditing(user, "Renew passport");
    const dueDate = screen.getByLabelText("Due date");

    expect(dueDate).toBeValid();
    expect(dueDate).toHaveAccessibleDescription(/Overdue/);
  });

  it("saves other changes while keeping the past date", async () => {
    const { user, onUpdate } = setup(overdue());

    await startEditing(user, "Renew passport");
    const title = screen.getByLabelText("Item");
    await user.clear(title);
    await user.type(title, "Renew passport urgently");
    await user.selectOptions(screen.getByLabelText("Priority"), "high");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith("late", {
      title: "Renew passport urgently",
      priority: "high",
      dueDate: "2026-02-01",
    });
  });

  it("still refuses a different past date", async () => {
    const { user, onUpdate } = setup(overdue());

    await startEditing(user, "Renew passport");
    const dueDate = screen.getByLabelText("Due date");
    fireEvent.change(dueDate, { target: { value: "2026-03-01" } });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onUpdate).not.toHaveBeenCalled();
    expect(dueDate).toHaveAccessibleDescription(DUE_DATE_MESSAGES.past);
  });

  it("lets the date be moved to today or removed", async () => {
    const { user, onUpdate } = setup(overdue());

    await startEditing(user, "Renew passport");
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: TODAY } });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(
      "late",
      expect.objectContaining({ dueDate: TODAY }),
    );
  });
});
