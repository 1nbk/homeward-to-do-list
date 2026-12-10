import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  addItem,
  clearCompletedItems,
  deleteItem,
  setItemCompleted,
  updateItem,
} from "@/app/actions/items";
import { ListView } from "@/components/ListView";
import { toDateString } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { DUE_DATE_MESSAGES, isUuid, TITLE_MESSAGES } from "@/lib/validation";
import { makeTask } from "@/test/factories";

// The Server Actions are replaced, so no test needs Supabase or a network.
vi.mock("@/app/actions/items", () => ({
  addItem: vi.fn(),
  updateItem: vi.fn(),
  setItemCompleted: vi.fn(),
  deleteItem: vi.fn(),
  clearCompletedItems: vi.fn(),
}));

const LIST = { id: "list-1", name: "Groceries" };

const actions = [addItem, updateItem, setItemCompleted, deleteItem, clearCompletedItems];

beforeEach(() => {
  for (const action of actions) vi.mocked(action).mockReset().mockResolvedValue({ ok: true });
});

function renderList(items: readonly Task[] = []) {
  return render(<ListView list={LIST} items={items} />);
}

/** Lets the pending saves finish and React apply their results. */
async function settle() {
  await act(async () => {});
}

/** Titles of the visible items, top to bottom, read from each checkbox's label. */
function itemTitles(): string[] {
  return screen
    .queryAllByRole<HTMLInputElement>("checkbox")
    .map((checkbox) => checkbox.labels?.[0]?.textContent ?? "");
}

async function addNew(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.type(screen.getByLabelText("New item"), `${title}{Enter}`);
  await settle();
}

/** Clicks a button inside the open confirmation dialog. */
async function answerDialog(user: ReturnType<typeof userEvent.setup>, button: "Cancel" | "Delete") {
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: button }));
  await settle();
}

function threeItems(): Task[] {
  return [
    makeTask({ id: "groceries", title: "Buy groceries" }),
    makeTask({ id: "report", title: "Write report", completed: true }),
    makeTask({ id: "gym", title: "Book the gym" }),
  ];
}

describe("ListView", () => {
  it("shows the list name, a way back and an empty state", () => {
    renderList();

    expect(screen.getByRole("heading", { level: 1, name: "Groceries" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /All lists/ })).toHaveAttribute("href", "/lists");
    expect(screen.getByText("No items yet. Add your first one above.")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("0 items left");
    expect(screen.getByRole("button", { name: "Clear completed" })).toBeDisabled();
  });

  it("shows the items loaded by the server, with done items at the bottom", () => {
    renderList(threeItems());

    expect(itemTitles()).toEqual(["Buy groceries", "Book the gym", "Write report"]);
    expect(screen.getByRole("checkbox", { name: "Write report" })).toBeChecked();
  });

  it("shows done items struck through", () => {
    renderList(threeItems());

    expect(screen.getByText("Write report")).toHaveClass("line-through");
    expect(screen.getByText("Buy groceries")).not.toHaveClass("line-through");
  });

  it("adds items, newest first, saves them and counts what is left", async () => {
    const user = userEvent.setup();
    renderList();

    await addNew(user, "First");
    expect(screen.getByRole("status")).toHaveTextContent("1 item left");

    await addNew(user, "  Second  ");
    expect(itemTitles()).toEqual(["Second", "First"]);
    expect(screen.getByRole("status")).toHaveTextContent("2 items left");

    expect(addItem).toHaveBeenCalledTimes(2);
    const [listId, saved] = vi.mocked(addItem).mock.calls[1];
    expect(listId).toBe("list-1");
    expect(saved).toMatchObject({ title: "Second", priority: "medium", dueDate: null });
    expect(isUuid(saved.id)).toBe(true);
  });

  it("does not add or save an empty item", async () => {
    const user = userEvent.setup();
    renderList();

    await addNew(user, "   ");

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByLabelText("New item")).toHaveAccessibleDescription(
      TITLE_MESSAGES.required,
    );
    expect(addItem).not.toHaveBeenCalled();
  });

  it("marks an item done, moves it to the bottom and saves the new state", async () => {
    const user = userEvent.setup();
    renderList(threeItems());

    await user.click(screen.getByRole("checkbox", { name: "Buy groceries" }));
    await settle();

    expect(screen.getByRole("checkbox", { name: "Buy groceries" })).toBeChecked();
    expect(itemTitles()).toEqual(["Book the gym", "Buy groceries", "Write report"]);
    expect(screen.getByRole("status")).toHaveTextContent("1 item left");
    expect(setItemCompleted).toHaveBeenCalledExactlyOnceWith("groceries", true);
  });

  it("marks a done item as not done again", async () => {
    const user = userEvent.setup();
    renderList(threeItems());

    await user.click(screen.getByRole("checkbox", { name: "Write report" }));
    await settle();

    expect(screen.getByRole("checkbox", { name: "Write report" })).not.toBeChecked();
    expect(setItemCompleted).toHaveBeenCalledExactlyOnceWith("report", false);
  });

  it("edits an item inline and saves it", async () => {
    const user = userEvent.setup();
    renderList([makeTask({ id: "book", title: "Reed a book" })]);

    await user.click(screen.getByRole("button", { name: "Edit item: Reed a book" }));
    const field = screen.getByLabelText("Item");
    await user.clear(field);
    await user.type(field, "Read a book{Enter}");
    await settle();

    expect(itemTitles()).toEqual(["Read a book"]);
    expect(updateItem).toHaveBeenCalledExactlyOnceWith("book", {
      title: "Read a book",
      priority: "medium",
      dueDate: null,
    });
  });

  it("deletes an item once confirmed and moves focus to the list heading", async () => {
    const user = userEvent.setup();
    renderList(threeItems());

    await user.click(screen.getByRole("button", { name: "Delete item: Buy groceries" }));
    await answerDialog(user, "Delete");

    expect(itemTitles()).toEqual(["Book the gym", "Write report"]);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Items" })).toHaveFocus();
    expect(deleteItem).toHaveBeenCalledExactlyOnceWith("groceries");
  });

  it("filters by All, Open and Done and marks the chosen filter", async () => {
    const user = userEvent.setup();
    renderList(threeItems());
    const filters = within(screen.getByRole("group", { name: "Filter items" }));

    expect(filters.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");

    await user.click(filters.getByRole("button", { name: "Open" }));
    expect(itemTitles()).toEqual(["Buy groceries", "Book the gym"]);
    expect(filters.getByRole("button", { name: "Open" })).toHaveAttribute("aria-pressed", "true");
    expect(filters.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");

    await user.click(filters.getByRole("button", { name: "Done" }));
    expect(itemTitles()).toEqual(["Write report"]);

    await user.click(filters.getByRole("button", { name: "All" }));
    expect(itemTitles()).toHaveLength(3);
  });

  it("keeps counting all open items while a filter is on", async () => {
    const user = userEvent.setup();
    renderList(threeItems());

    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.getByRole("status")).toHaveTextContent("2 items left");
  });

  it("searches by title, ignoring case", async () => {
    const user = userEvent.setup();
    renderList(threeItems());

    await user.type(screen.getByRole("searchbox", { name: "Search items" }), "GYM");

    expect(itemTitles()).toEqual(["Book the gym"]);
  });

  it("says so when nothing matches the search", async () => {
    const user = userEvent.setup();
    renderList(threeItems());

    await user.type(screen.getByRole("searchbox", { name: "Search items" }), "zzz");

    expect(screen.getByText("No items match your filter or search.")).toBeInTheDocument();
    expect(screen.queryByText(/No items yet/)).not.toBeInTheDocument();
  });

  it("clears only the done items once confirmed", async () => {
    const user = userEvent.setup();
    renderList(threeItems());

    await user.click(screen.getByRole("button", { name: "Clear completed" }));
    await answerDialog(user, "Delete");

    expect(itemTitles()).toEqual(["Buy groceries", "Book the gym"]);
    expect(screen.getByRole("button", { name: "Clear completed" })).toBeDisabled();
    expect(screen.getByRole("heading", { name: "Items" })).toHaveFocus();
    expect(clearCompletedItems).toHaveBeenCalledExactlyOnceWith("list-1");
  });

  it("follows fresh rows from the server", () => {
    const { rerender } = renderList(threeItems());

    rerender(<ListView list={LIST} items={[makeTask({ title: "Added on another device" })]} />);

    expect(itemTitles()).toEqual(["Added on another device"]);
  });

  it("can be used with the keyboard alone", async () => {
    const user = userEvent.setup();
    renderList();

    screen.getByLabelText("New item").focus();
    await user.keyboard("Keyboard item{Enter}");
    await settle();

    const checkbox = screen.getByRole("checkbox", { name: "Keyboard item" });
    checkbox.focus();
    await user.keyboard(" ");
    await settle();
    expect(checkbox).toBeChecked();

    await user.tab();
    expect(screen.getByRole("button", { name: "Edit item: Keyboard item" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByLabelText("Item")).toHaveFocus();
    await user.keyboard("{Escape}");

    await user.tab();
    expect(screen.getByRole("button", { name: "Delete item: Keyboard item" })).toHaveFocus();
    await user.keyboard("{Enter}");

    // The confirmation opens on Cancel; Tab reaches Delete.
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await settle();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});

describe("ListView validation", () => {
  const newItem = () => screen.getByLabelText("New item");

  it("shows an error for an empty item and clears it when fixed", async () => {
    const user = userEvent.setup();
    renderList();

    await user.click(screen.getByRole("button", { name: "Add item" }));
    expect(newItem()).toBeInvalid();
    expect(newItem()).toHaveAccessibleDescription(TITLE_MESSAGES.required);
    expect(newItem()).toHaveFocus();

    await user.type(newItem(), "Now it has text");
    expect(newItem()).toBeValid();
    expect(screen.queryByText(TITLE_MESSAGES.required)).not.toBeInTheDocument();

    await user.keyboard("{Enter}");
    await settle();
    expect(itemTitles()).toEqual(["Now it has text"]);
  });

  it("shows an error for a duplicate of an open item", async () => {
    const user = userEvent.setup();
    renderList([makeTask({ title: "Buy milk" })]);

    await addNew(user, "  BUY   milk ");

    expect(itemTitles()).toEqual(["Buy milk"]);
    expect(newItem()).toHaveAccessibleDescription(TITLE_MESSAGES.duplicate);
    expect(addItem).not.toHaveBeenCalled();
  });

  it("allows the same text again once the first item is done", async () => {
    const user = userEvent.setup();
    renderList([makeTask({ title: "Buy milk", completed: true })]);

    await addNew(user, "Buy milk");

    expect(itemTitles()).toEqual(["Buy milk", "Buy milk"]);
  });

  it("clears a duplicate error when the other item is marked done", async () => {
    const user = userEvent.setup();
    renderList([makeTask({ title: "Buy milk" })]);
    await addNew(user, "Buy milk");
    expect(newItem()).toBeInvalid();

    await user.click(screen.getByRole("checkbox", { name: "Buy milk" }));
    await settle();

    expect(newItem()).toBeValid();
  });

  it("saves titles with repeated spaces collapsed", async () => {
    const user = userEvent.setup();
    renderList();

    await addNew(user, "Plan    the     trip");

    expect(itemTitles()).toEqual(["Plan the trip"]);
    expect(vi.mocked(addItem).mock.calls[0][1].title).toBe("Plan the trip");
  });

  it("refuses to rename an item to match another open item", async () => {
    const user = userEvent.setup();
    renderList([makeTask({ title: "Second" }), makeTask({ title: "First" })]);

    await user.click(screen.getByRole("button", { name: "Edit item: Second" }));
    const field = screen.getByLabelText("Item");
    await user.clear(field);
    await user.type(field, "first{Enter}");

    expect(field).toHaveAccessibleDescription(TITLE_MESSAGES.duplicate);
    expect(field).toHaveFocus();
    expect(updateItem).not.toHaveBeenCalled();
  });

  describe("with a fixed date", () => {
    const now = new Date(2026, 2, 10, 12, 0);
    const today = toDateString(now);
    const yesterday = toDateString(new Date(2026, 2, 9));

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(now);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("shows an error for a due date in the past and clears it when fixed", async () => {
      const user = userEvent.setup();
      renderList();
      const dueDate = screen.getByLabelText(/due date/i);

      await user.type(newItem(), "Post the letter");
      fireEvent.change(dueDate, { target: { value: yesterday } });
      await user.click(screen.getByRole("button", { name: "Add item" }));

      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      expect(dueDate).toBeInvalid();
      expect(dueDate).toHaveAccessibleDescription(DUE_DATE_MESSAGES.past);
      expect(dueDate).toHaveFocus();
      expect(addItem).not.toHaveBeenCalled();

      fireEvent.change(dueDate, { target: { value: today } });
      expect(dueDate).toBeValid();
      expect(screen.queryByText(DUE_DATE_MESSAGES.past)).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Add item" }));
      await settle();
      expect(itemTitles()).toEqual(["Post the letter"]);
      expect(vi.mocked(addItem).mock.calls[0][1].dueDate).toBe(today);
    });

    it("highlights an item with a past date as overdue and still lets it be edited", async () => {
      const user = userEvent.setup();
      renderList([makeTask({ id: "late", title: "Renew passport", dueDate: "2026-01-20" })]);

      expect(screen.getByText(/Overdue/)).toBeInTheDocument();
      expect(screen.getByRole("listitem")).toHaveClass("border-l-danger");

      await user.click(screen.getByRole("button", { name: "Edit item: Renew passport" }));
      const field = screen.getByLabelText("Item");
      await user.clear(field);
      await user.type(field, "Renew passport today{Enter}");
      await settle();

      expect(itemTitles()).toEqual(["Renew passport today"]);
      expect(screen.getByText(/Overdue/)).toBeInTheDocument();
    });

    it("does not highlight a done item or one due today", () => {
      renderList([
        makeTask({ title: "Due today", dueDate: today }),
        makeTask({ title: "Finished late", dueDate: "2026-01-20", completed: true }),
      ]);

      expect(screen.queryByText(/Overdue/)).not.toBeInTheDocument();
      for (const row of screen.getAllByRole("listitem")) {
        expect(row).not.toHaveClass("border-l-danger");
      }
    });
  });
});

describe("ListView when saving fails", () => {
  it("undoes the change, explains why and saves it on retry", async () => {
    const user = userEvent.setup();
    renderList();
    expect(screen.queryByText("Your change wasn't saved")).not.toBeInTheDocument();

    vi.mocked(addItem).mockResolvedValueOnce({ ok: false, error: "The server said no." });
    await addNew(user, "Unsaved item");

    expect(itemTitles()).toEqual([]);
    const heading = screen.getByText("Your change wasn't saved");
    expect(heading.closest("[aria-live]")).toHaveAttribute("aria-live", "assertive");
    expect(screen.getByText("The server said no.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    await settle();

    expect(screen.queryByText("Your change wasn't saved")).not.toBeInTheDocument();
    expect(itemTitles()).toEqual(["Unsaved item"]);
    expect(addItem).toHaveBeenCalledTimes(2);
  });

  it("undoes a tick that could not be saved", async () => {
    const user = userEvent.setup();
    vi.mocked(setItemCompleted).mockResolvedValueOnce({ ok: false, error: "Nope." });
    renderList(threeItems());

    await user.click(screen.getByRole("checkbox", { name: "Buy groceries" }));
    await settle();

    expect(screen.getByRole("checkbox", { name: "Buy groceries" })).not.toBeChecked();
    expect(screen.getByText("Nope.")).toBeInTheDocument();
  });

  it("puts a deleted item back when the delete could not be saved", async () => {
    const user = userEvent.setup();
    vi.mocked(deleteItem).mockRejectedValueOnce(new Error("offline"));
    renderList(threeItems());

    await user.click(screen.getByRole("button", { name: "Delete item: Buy groceries" }));
    await answerDialog(user, "Delete");

    await waitFor(() => expect(itemTitles()).toHaveLength(3));
    expect(screen.getByText("Your change wasn't saved")).toBeInTheDocument();
  });

  it("lets the message be dismissed", async () => {
    const user = userEvent.setup();
    vi.mocked(addItem).mockResolvedValueOnce({ ok: false, error: "The server said no." });
    renderList();
    await addNew(user, "Unsaved item");

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(screen.queryByText("Your change wasn't saved")).not.toBeInTheDocument();
  });
});

describe("ListView delete confirmation", () => {
  const deleteGroceries = () => screen.getByRole("button", { name: "Delete item: Buy groceries" });

  async function openDeleteDialog() {
    const user = userEvent.setup();
    renderList(threeItems());
    await user.click(deleteGroceries());
    return { user, dialog: screen.getByRole("alertdialog") };
  }

  it("asks before deleting, naming the item", async () => {
    const { dialog } = await openDeleteDialog();

    expect(dialog).toHaveAccessibleName("Delete item?");
    expect(dialog).toHaveAccessibleDescription(
      'Are you sure you want to delete "Buy groceries"? This can\'t be undone.',
    );
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(itemTitles()).toHaveLength(3);
    expect(deleteItem).not.toHaveBeenCalled();
  });

  it("keeps the item when Cancel is chosen and returns focus to the delete button", async () => {
    const { user } = await openDeleteDialog();

    await answerDialog(user, "Cancel");

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(itemTitles()).toHaveLength(3);
    expect(deleteGroceries()).toHaveFocus();
    expect(deleteItem).not.toHaveBeenCalled();
  });

  it("keeps the item when Escape is pressed", async () => {
    const { user } = await openDeleteDialog();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(itemTitles()).toHaveLength(3);
    expect(deleteGroceries()).toHaveFocus();
  });

  it("keeps the item when Enter is pressed by accident", async () => {
    const { user } = await openDeleteDialog();

    await user.keyboard("{Enter}");

    expect(itemTitles()).toHaveLength(3);
    expect(deleteItem).not.toHaveBeenCalled();
  });

  it("keeps the item when the backdrop is clicked", async () => {
    const { user } = await openDeleteDialog();

    await user.click(screen.getByTestId("dialog-backdrop"));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(itemTitles()).toHaveLength(3);
  });
});

describe("ListView clear completed confirmation", () => {
  const clearButton = () => screen.getByRole("button", { name: "Clear completed" });

  function withDone(done: number): Task[] {
    return [
      makeTask({ title: "Still to do" }),
      ...Array.from({ length: done }, (_, index) =>
        makeTask({ title: `Done ${index + 1}`, completed: true }),
      ),
    ];
  }

  it("is disabled when there is nothing to clear", () => {
    renderList(withDone(0));
    expect(clearButton()).toBeDisabled();
  });

  it("asks with the real number of done items", async () => {
    const user = userEvent.setup();
    renderList(withDone(3));

    await user.click(clearButton());

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAccessibleName("Delete 3 done items?");
    expect(dialog).toHaveAccessibleDescription("This can't be undone.");
    expect(itemTitles()).toHaveLength(4);
  });

  it("uses the singular for one done item", async () => {
    const user = userEvent.setup();
    renderList(withDone(1));

    await user.click(clearButton());

    expect(screen.getByRole("alertdialog")).toHaveAccessibleName("Delete 1 done item?");
  });

  it("counts every done item, even ones hidden by a filter", async () => {
    const user = userEvent.setup();
    renderList(withDone(2));
    await user.click(screen.getByRole("button", { name: "Open" }));

    await user.click(clearButton());

    expect(screen.getByRole("alertdialog")).toHaveAccessibleName("Delete 2 done items?");
  });

  it("keeps everything when Cancel is chosen and returns focus to the button", async () => {
    const user = userEvent.setup();
    renderList(withDone(3));

    await user.click(clearButton());
    await answerDialog(user, "Cancel");

    expect(itemTitles()).toHaveLength(4);
    expect(clearButton()).toBeEnabled();
    expect(clearButton()).toHaveFocus();
    expect(clearCompletedItems).not.toHaveBeenCalled();
  });

  it("removes the done items when Delete is chosen, then disables the button", async () => {
    const user = userEvent.setup();
    renderList(withDone(3));

    await user.click(clearButton());
    await answerDialog(user, "Delete");

    expect(itemTitles()).toEqual(["Still to do"]);
    expect(clearButton()).toBeDisabled();
  });
});
