import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createList, deleteList, renameList } from "@/app/actions/lists";
import { ListsView } from "@/components/ListsView";
import type { List } from "@/lib/types";
import { isUuid, LIST_NAME_MESSAGES } from "@/lib/validation";
import { makeList } from "@/test/factories";

// The Server Actions are replaced, so no test needs Supabase or a network.
vi.mock("@/app/actions/lists", () => ({
  createList: vi.fn(),
  renameList: vi.fn(),
  deleteList: vi.fn(),
}));

beforeEach(() => {
  for (const action of [createList, renameList, deleteList]) {
    vi.mocked(action).mockReset().mockResolvedValue({ ok: true });
  }
});

/** Lets the pending saves finish and React apply their results. */
async function settle() {
  await act(async () => {});
}

function twoLists(): List[] {
  return [
    makeList({ id: "groceries", name: "Groceries", openCount: 3 }),
    makeList({ id: "work", name: "Work", openCount: 0 }),
  ];
}

function listNames(): string[] {
  return screen.queryAllByRole("link").map((link) => link.textContent ?? "");
}

const newList = () => screen.getByLabelText("New list");

describe("ListsView", () => {
  it("tells a first-time user what to do", () => {
    render(<ListsView lists={[]} />);

    expect(screen.getByRole("heading", { level: 1, name: "Your lists" })).toBeInTheDocument();
    expect(screen.getByText("No lists yet. Create your first one above.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create list" })).toBeInTheDocument();
  });

  it("shows each list as a link with its number of open items", () => {
    render(<ListsView lists={twoLists()} />);

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]).getByRole("link", { name: "Groceries" })).toHaveAttribute(
      "href",
      "/lists/groceries",
    );
    expect(within(rows[0]).getByText("3 open")).toBeInTheDocument();
    expect(within(rows[1]).getByText("0 open")).toBeInTheDocument();
  });

  it("creates a list at the top, saves it and empties the field", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={twoLists()} />);

    await user.type(newList(), "  Holiday   plans {Enter}");
    await settle();

    expect(listNames()).toEqual(["Holiday plans", "Groceries", "Work"]);
    expect(newList()).toHaveValue("");
    expect(newList()).toHaveFocus();

    const [saved] = vi.mocked(createList).mock.calls[0];
    expect(saved.name).toBe("Holiday plans");
    expect(isUuid(saved.id)).toBe(true);
  });

  it("allows two lists with the same name", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={twoLists()} />);

    await user.type(newList(), "Groceries{Enter}");
    await settle();

    expect(listNames()).toEqual(["Groceries", "Groceries", "Work"]);
  });

  it("refuses an empty name and clears the error when fixed", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={[]} />);

    await user.click(screen.getByRole("button", { name: "Create list" }));

    expect(newList()).toBeInvalid();
    expect(newList()).toHaveAccessibleDescription(LIST_NAME_MESSAGES.required);
    expect(newList()).toHaveFocus();
    expect(createList).not.toHaveBeenCalled();

    await user.type(newList(), "Chores");
    expect(newList()).toBeValid();
  });

  it("refuses a name over 100 characters", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={[]} />);

    await user.click(newList());
    await user.paste("a".repeat(101));
    await user.keyboard("{Enter}");

    expect(newList()).toHaveAccessibleDescription(LIST_NAME_MESSAGES.tooLong);
    expect(createList).not.toHaveBeenCalled();
  });

  it("renames a list inline and saves the new name", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={twoLists()} />);

    await user.click(screen.getByRole("button", { name: "Rename list: Groceries" }));
    const field = screen.getByLabelText("List name");
    expect(field).toHaveValue("Groceries");
    expect(field).toHaveFocus();

    await user.clear(field);
    await user.type(field, "Food shop{Enter}");
    await settle();

    expect(listNames()).toEqual(["Food shop", "Work"]);
    expect(renameList).toHaveBeenCalledExactlyOnceWith("groceries", "Food shop");
    expect(screen.getByRole("button", { name: "Rename list: Food shop" })).toHaveFocus();
  });

  it("refuses to rename a list to nothing", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={twoLists()} />);

    await user.click(screen.getByRole("button", { name: "Rename list: Groceries" }));
    const field = screen.getByLabelText("List name");
    await user.clear(field);
    await user.keyboard("{Enter}");

    expect(field).toHaveAccessibleDescription(LIST_NAME_MESSAGES.required);
    expect(renameList).not.toHaveBeenCalled();
  });

  it("cancels a rename with Escape", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={twoLists()} />);

    await user.click(screen.getByRole("button", { name: "Rename list: Groceries" }));
    await user.type(screen.getByLabelText("List name"), " and more{Escape}");

    expect(listNames()).toEqual(["Groceries", "Work"]);
    expect(renameList).not.toHaveBeenCalled();
  });

  it("does not save a rename that changes nothing", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={twoLists()} />);

    await user.click(screen.getByRole("button", { name: "Rename list: Groceries" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(renameList).not.toHaveBeenCalled();
    expect(listNames()).toEqual(["Groceries", "Work"]);
  });

  it("asks before deleting a list, naming it", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={twoLists()} />);

    await user.click(screen.getByRole("button", { name: "Delete list: Groceries" }));

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAccessibleName("Delete list?");
    expect(dialog).toHaveAccessibleDescription(
      'Are you sure you want to delete "Groceries" and everything in it? This can\'t be undone.',
    );
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(deleteList).not.toHaveBeenCalled();
  });

  it("keeps the list when the confirmation is cancelled", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={twoLists()} />);

    await user.click(screen.getByRole("button", { name: "Delete list: Groceries" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(listNames()).toEqual(["Groceries", "Work"]);
    expect(deleteList).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Delete list: Groceries" })).toHaveFocus();
  });

  it("deletes the list once confirmed", async () => {
    const user = userEvent.setup();
    render(<ListsView lists={twoLists()} />);

    await user.click(screen.getByRole("button", { name: "Delete list: Groceries" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await settle();

    expect(listNames()).toEqual(["Work"]);
    expect(deleteList).toHaveBeenCalledExactlyOnceWith("groceries");
    expect(screen.getByRole("heading", { name: "Your lists" })).toHaveFocus();
  });

  it("puts the list back and explains when a delete could not be saved", async () => {
    const user = userEvent.setup();
    vi.mocked(deleteList).mockResolvedValueOnce({ ok: false, error: "The server said no." });
    render(<ListsView lists={twoLists()} />);

    await user.click(screen.getByRole("button", { name: "Delete list: Groceries" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await settle();

    expect(listNames()).toEqual(["Groceries", "Work"]);
    expect(screen.getByText("Your change wasn't saved")).toBeInTheDocument();
    expect(screen.getByText("The server said no.")).toBeInTheDocument();
  });

  it("follows fresh rows from the server, such as a new open count", () => {
    const { rerender } = render(<ListsView lists={twoLists()} />);

    rerender(<ListsView lists={[makeList({ id: "groceries", name: "Groceries", openCount: 2 })]} />);

    expect(listNames()).toEqual(["Groceries"]);
    expect(screen.getByText("2 open")).toBeInTheDocument();
  });
});
