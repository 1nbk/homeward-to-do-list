import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TaskForm } from "@/components/TaskForm";
import type { Task } from "@/lib/types";
import { DUE_DATE_MESSAGES, TITLE_MESSAGES } from "@/lib/validation";
import { makeTask } from "@/test/factories";

const TODAY = "2026-03-10";
const YESTERDAY = "2026-03-09";

function setup(tasks: readonly Task[] = []) {
  const onAdd = vi.fn();
  render(<TaskForm tasks={tasks} today={TODAY} onAdd={onAdd} />);
  return {
    onAdd,
    user: userEvent.setup(),
    title: screen.getByLabelText("New item"),
    dueDate: screen.getByLabelText(/due date/i),
    priority: screen.getByLabelText("Priority"),
    submit: screen.getByRole("button", { name: "Add item" }),
  };
}

/** Sets a field's value in one step, like a paste. */
function fill(field: HTMLElement, value: string) {
  fireEvent.change(field, { target: { value } });
}

describe("TaskForm", () => {
  it("labels every field", () => {
    const { title, dueDate, priority } = setup();
    expect(title).toHaveAttribute("type", "text");
    expect(title).toBeRequired();
    expect(dueDate).toHaveAttribute("type", "date");
    expect(priority).toHaveValue("medium");
  });

  it("adds a task when Enter is pressed", async () => {
    const { user, title, onAdd } = setup();

    await user.type(title, "Water the plants{Enter}");

    expect(onAdd).toHaveBeenCalledExactlyOnceWith({
      title: "Water the plants",
      priority: "medium",
      dueDate: null,
    });
  });

  it("adds a task with a due date and priority from the button", async () => {
    const { user, title, dueDate, priority, submit, onAdd } = setup();

    await user.type(title, "File taxes");
    fill(dueDate, "2030-04-15");
    await user.selectOptions(priority, "high");
    await user.click(submit);

    expect(onAdd).toHaveBeenCalledExactlyOnceWith({
      title: "File taxes",
      priority: "high",
      dueDate: "2030-04-15",
    });
  });

  it("trims the title and collapses repeated spaces", async () => {
    const { user, title, onAdd } = setup();

    await user.type(title, "   Buy    oat   milk   {Enter}");

    expect(onAdd).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ title: "Buy oat milk" }),
    );
  });

  it("resets the form and keeps focus in the title field after adding", async () => {
    const { user, title, dueDate, priority, submit } = setup();

    await user.type(title, "Something");
    fill(dueDate, "2030-04-15");
    await user.selectOptions(priority, "low");
    await user.click(submit);

    expect(title).toHaveValue("");
    expect(dueDate).toHaveValue("");
    expect(priority).toHaveValue("medium");
    expect(title).toHaveFocus();
  });

  it("shows no errors before the first attempt", async () => {
    const { user, title } = setup();
    await user.type(title, "   ");
    expect(title).toBeValid();
    expect(title).not.toHaveAccessibleDescription();
  });

  describe("an empty task", () => {
    it("is rejected with a message under the field", async () => {
      const { user, title, submit, onAdd } = setup();

      await user.click(submit);

      expect(onAdd).not.toHaveBeenCalled();
      expect(screen.getByText(TITLE_MESSAGES.required)).toBeInTheDocument();
      expect(title).toBeInvalid();
      expect(title).toHaveAccessibleDescription(TITLE_MESSAGES.required);
    });

    it("is rejected when it is only spaces", async () => {
      const { user, title, onAdd } = setup();

      await user.type(title, "     {Enter}");

      expect(onAdd).not.toHaveBeenCalled();
      expect(title).toHaveAccessibleDescription(TITLE_MESSAGES.required);
    });

    it("keeps focus on the field with the error", async () => {
      const { user, title, submit } = setup();
      await user.click(submit);
      expect(title).toHaveFocus();
    });

    it("announces the error through a live region", async () => {
      const { user, submit } = setup();
      await user.click(submit);
      expect(screen.getByText(TITLE_MESSAGES.required).parentElement).toHaveAttribute(
        "aria-live",
        "polite",
      );
    });

    it("clears the error as soon as the user types something", async () => {
      const { user, title, submit } = setup();

      await user.click(submit);
      await user.type(title, "a");

      expect(screen.queryByText(TITLE_MESSAGES.required)).not.toBeInTheDocument();
      expect(title).toBeValid();
      expect(title).not.toHaveAccessibleDescription();
    });

    it("keeps the error while the input is still only spaces", async () => {
      const { user, title, submit } = setup();

      await user.click(submit);
      await user.type(title, "   ");

      expect(title).toBeInvalid();
    });
  });

  describe("a duplicate task", () => {
    const existing = [
      makeTask({ title: "Buy milk" }),
      makeTask({ title: "Pay rent", completed: true }),
    ];

    it("is rejected, ignoring case and spacing", async () => {
      const { user, title, onAdd } = setup(existing);

      await user.type(title, "  buy   MILK{Enter}");

      expect(onAdd).not.toHaveBeenCalled();
      expect(title).toBeInvalid();
      expect(title).toHaveAccessibleDescription(TITLE_MESSAGES.duplicate);
      expect(title).toHaveFocus();
    });

    it("clears the error once the text is different", async () => {
      const { user, title, onAdd } = setup(existing);

      await user.type(title, "Buy milk{Enter}");
      await user.type(title, " and eggs");
      expect(title).toBeValid();
      expect(screen.queryByText(TITLE_MESSAGES.duplicate)).not.toBeInTheDocument();

      await user.keyboard("{Enter}");
      expect(onAdd).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ title: "Buy milk and eggs" }),
      );
    });

    it("is allowed when the matching task is already completed", async () => {
      const { user, title, onAdd } = setup(existing);

      await user.type(title, "Pay rent{Enter}");

      expect(onAdd).toHaveBeenCalledOnce();
    });
  });

  describe("the 200 character limit", () => {
    it("hides the counter until the limit is near", async () => {
      const { title } = setup();

      fill(title, "a".repeat(179));
      expect(screen.queryByText(/\/ 200/)).not.toBeInTheDocument();

      fill(title, "a".repeat(180));
      expect(screen.getByText(/180 \/ 200/)).toBeInTheDocument();
      expect(title).toHaveAccessibleDescription(/180 \/ 200/);
    });

    it("updates the counter live", async () => {
      const { user, title } = setup();

      fill(title, "a".repeat(198));
      await user.type(title, "b");

      expect(screen.getByText(/199 \/ 200/)).toBeInTheDocument();
    });

    it("accepts exactly 200 characters", async () => {
      const { user, title, submit, onAdd } = setup();

      fill(title, "a".repeat(200));
      await user.click(submit);

      expect(onAdd).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ title: "a".repeat(200) }),
      );
    });

    it("rejects 201 characters and recovers when one is removed", async () => {
      const { user, title, submit, onAdd } = setup();

      fill(title, "a".repeat(201));
      expect(screen.getByText(/201 \/ 200/)).toBeInTheDocument();
      await user.click(submit);

      expect(onAdd).not.toHaveBeenCalled();
      expect(title).toBeInvalid();
      expect(title).toHaveAccessibleDescription(new RegExp(TITLE_MESSAGES.tooLong));
      expect(title).toHaveFocus();

      await user.type(title, "{Backspace}");
      expect(title).toBeValid();
      expect(screen.queryByText(TITLE_MESSAGES.tooLong)).not.toBeInTheDocument();
    });
  });

  describe("the due date", () => {
    it("rejects a date in the past and focuses the date field", async () => {
      const { user, title, dueDate, submit, onAdd } = setup();

      await user.type(title, "Time travel");
      fill(dueDate, YESTERDAY);
      await user.click(submit);

      expect(onAdd).not.toHaveBeenCalled();
      expect(dueDate).toBeInvalid();
      expect(dueDate).toHaveAccessibleDescription(DUE_DATE_MESSAGES.past);
      expect(dueDate).toHaveFocus();
      expect(title).toBeValid();
    });

    it("clears the error when the date is fixed", async () => {
      const { user, title, dueDate, submit, onAdd } = setup();

      await user.type(title, "Time travel");
      fill(dueDate, YESTERDAY);
      await user.click(submit);
      fill(dueDate, TODAY);

      expect(dueDate).toBeValid();
      expect(screen.queryByText(DUE_DATE_MESSAGES.past)).not.toBeInTheDocument();

      await user.click(submit);
      expect(onAdd).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ dueDate: TODAY }),
      );
    });

    it("clears the error when the date is removed", async () => {
      const { user, title, dueDate, submit } = setup();

      await user.type(title, "Time travel");
      fill(dueDate, YESTERDAY);
      await user.click(submit);
      fill(dueDate, "");

      expect(dueDate).toBeValid();
    });

    it("accepts today", async () => {
      const { user, title, dueDate, submit, onAdd } = setup();

      await user.type(title, "Do it now");
      fill(dueDate, TODAY);
      await user.click(submit);

      expect(onAdd).toHaveBeenCalledOnce();
    });

    it("offers today as the earliest date in the picker", () => {
      const { dueDate } = setup();
      expect(dueDate).toHaveAttribute("min", TODAY);
    });
  });

  it("shows both errors and focuses the first when two fields are wrong", async () => {
    const { user, title, dueDate, submit } = setup();

    fill(dueDate, YESTERDAY);
    await user.click(submit);

    expect(title).toBeInvalid();
    expect(dueDate).toBeInvalid();
    expect(title).toHaveFocus();
  });
});
