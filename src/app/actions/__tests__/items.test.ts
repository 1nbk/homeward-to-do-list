import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  addItem,
  clearCompletedItems,
  deleteItem,
  setItemCompleted,
  updateItem,
} from "@/app/actions/items";
import { ACTION_MESSAGES } from "@/lib/actionResult";
import { DUE_DATE_MESSAGES, TITLE_MESSAGES } from "@/lib/validation";
import { uuid } from "@/test/factories";
import { createFakeSupabase, TEST_USER, type FakeSupabase } from "@/test/fakeSupabase";

// No real Supabase: the actions get a fake client that records their queries.
let fake: FakeSupabase;

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => fake.client),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

const LIST_ID = uuid(1);
const ITEM_ID = uuid(2);
const OTHER_ID = uuid(3);

const input = (overrides = {}) => ({
  id: ITEM_ID,
  title: "Buy milk",
  dueDate: null,
  priority: "medium",
  ...overrides,
});

function row(overrides = {}) {
  return {
    id: OTHER_ID,
    title: "Existing",
    completed: false,
    priority: "medium",
    due_date: null,
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  fake = createFakeSupabase();
  vi.mocked(revalidatePath).mockClear();
  // Noon UTC on 10 March 2026.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-03-10T12:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("every item action", () => {
  it("refuses a signed-out caller before touching the database", async () => {
    fake = createFakeSupabase(null);

    await expect(addItem(LIST_ID, input())).rejects.toThrow("REDIRECT /login");
    await expect(updateItem(ITEM_ID, input())).rejects.toThrow("REDIRECT /login");
    await expect(setItemCompleted(ITEM_ID, true)).rejects.toThrow("REDIRECT /login");
    await expect(deleteItem(ITEM_ID)).rejects.toThrow("REDIRECT /login");
    await expect(clearCompletedItems(LIST_ID)).rejects.toThrow("REDIRECT /login");

    expect(fake.queries).toHaveLength(0);
  });

  it("refuses ids that are not UUIDs before touching the database", async () => {
    const invalid = { ok: false, error: ACTION_MESSAGES.invalidRequest };

    expect(await addItem("1 or 1=1", input())).toEqual(invalid);
    expect(await addItem(LIST_ID, input({ id: "nope" }))).toEqual(invalid);
    expect(await updateItem("nope", input())).toEqual(invalid);
    expect(await setItemCompleted("nope", true)).toEqual(invalid);
    expect(await deleteItem("nope")).toEqual(invalid);
    expect(await clearCompletedItems("nope")).toEqual(invalid);

    expect(fake.queries).toHaveLength(0);
  });
});

describe("addItem", () => {
  it("saves a valid item for the signed-in user with a cleaned-up title", async () => {
    const result = await addItem(
      LIST_ID,
      input({ title: "  Buy    milk ", dueDate: "2026-03-12", priority: "high" }),
    );

    expect(result).toEqual({ ok: true });
    const [insert] = fake.writes("items", "insert");
    expect(insert.steps[0]).toEqual([
      "insert",
      {
        id: ITEM_ID,
        list_id: LIST_ID,
        user_id: TEST_USER.id,
        title: "Buy milk",
        priority: "high",
        due_date: "2026-03-12",
      },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/lists", "layout");
  });

  it.each([
    ["an empty title", { title: "   " }, TITLE_MESSAGES.required],
    ["a title over 200 characters", { title: "a".repeat(201) }, TITLE_MESSAGES.tooLong],
    ["a title that is not text", { title: 42 }, TITLE_MESSAGES.required],
    ["a date that does not exist", { dueDate: "2026-02-31" }, DUE_DATE_MESSAGES.invalid],
    ["a date well in the past", { dueDate: "2026-03-01" }, DUE_DATE_MESSAGES.past],
  ])("refuses %s even if the browser check was skipped", async (_name, overrides, error) => {
    const result = await addItem(LIST_ID, input(overrides) as never);

    expect(result).toEqual({ ok: false, error });
    expect(fake.writes("items", "insert")).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses a duplicate of an open item in the same list", async () => {
    fake.respond("items", { data: [row({ title: "Buy milk" })] });

    const result = await addItem(LIST_ID, input({ title: " buy  MILK" }));

    expect(result).toEqual({ ok: false, error: TITLE_MESSAGES.duplicate });
    expect(fake.writes("items", "insert")).toHaveLength(0);
    // The duplicate check only looked at this list.
    expect(fake.queries[0].steps).toContainEqual(["eq", "list_id", LIST_ID]);
  });

  it("allows the same text as an item that is already done", async () => {
    fake.respond("items", { data: [row({ title: "Buy milk", completed: true })] });

    expect(await addItem(LIST_ID, input())).toEqual({ ok: true });
  });

  it("accepts yesterday's date, because it may still be today for the user", async () => {
    expect(await addItem(LIST_ID, input({ dueDate: "2026-03-09" }))).toEqual({ ok: true });
  });

  it("stores an unknown priority as medium", async () => {
    await addItem(LIST_ID, input({ priority: "urgent" }));

    const [insert] = fake.writes("items", "insert");
    expect(insert.steps[0][1]).toMatchObject({ priority: "medium" });
  });

  it("reports a failure when the database refuses the row", async () => {
    fake.respond("items", { data: [] });
    fake.respond("items", { error: { message: "violates row-level security policy" } });

    const result = await addItem(LIST_ID, input());

    expect(result).toEqual({ ok: false, error: ACTION_MESSAGES.saveFailed });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("reports a failure when the existing items can't be read", async () => {
    fake.respond("items", { error: { message: "timeout" } });

    expect(await addItem(LIST_ID, input())).toEqual({
      ok: false,
      error: ACTION_MESSAGES.saveFailed,
    });
    expect(fake.writes("items", "insert")).toHaveLength(0);
  });
});

describe("updateItem", () => {
  const current = (overrides = {}) => ({
    data: { id: ITEM_ID, list_id: LIST_ID, due_date: null, ...overrides },
  });

  it("saves the new title, priority and due date", async () => {
    fake.respond("items", current());
    fake.respond("items", { data: [row({ id: ITEM_ID, title: "Buy milk" })] });
    fake.respond("items", { data: [{ id: ITEM_ID }] });

    const result = await updateItem(ITEM_ID, {
      title: " Buy oat  milk ",
      priority: "low",
      dueDate: "2026-03-20",
    });

    expect(result).toEqual({ ok: true });
    const [update] = fake.writes("items", "update");
    expect(update.steps).toContainEqual([
      "update",
      { title: "Buy oat milk", priority: "low", due_date: "2026-03-20" },
    ]);
    expect(update.steps).toContainEqual(["eq", "id", ITEM_ID]);
    expect(revalidatePath).toHaveBeenCalledWith("/lists", "layout");
  });

  it("says the item is gone when the user can't see it", async () => {
    fake.respond("items", { data: null });

    expect(await updateItem(ITEM_ID, input())).toEqual({
      ok: false,
      error: ACTION_MESSAGES.itemMissing,
    });
    expect(fake.writes("items", "update")).toHaveLength(0);
  });

  it("refuses an empty title", async () => {
    fake.respond("items", current());

    expect(await updateItem(ITEM_ID, input({ title: "" }))).toEqual({
      ok: false,
      error: TITLE_MESSAGES.required,
    });
    expect(fake.writes("items", "update")).toHaveLength(0);
  });

  it("refuses a title that another open item in the list already has", async () => {
    fake.respond("items", current());
    fake.respond("items", { data: [row({ id: ITEM_ID }), row({ title: "Feed the cat" })] });

    expect(await updateItem(ITEM_ID, input({ title: "feed the CAT" }))).toEqual({
      ok: false,
      error: TITLE_MESSAGES.duplicate,
    });
  });

  it("lets an item keep its own title", async () => {
    fake.respond("items", current());
    fake.respond("items", { data: [row({ id: ITEM_ID, title: "Buy milk" })] });
    fake.respond("items", { data: [{ id: ITEM_ID }] });

    expect(await updateItem(ITEM_ID, input({ priority: "high" }))).toEqual({ ok: true });
  });

  it("lets an overdue item keep the past date it already has", async () => {
    fake.respond("items", current({ due_date: "2026-01-20" }));
    fake.respond("items", { data: [] });
    fake.respond("items", { data: [{ id: ITEM_ID }] });

    expect(await updateItem(ITEM_ID, input({ dueDate: "2026-01-20" }))).toEqual({ ok: true });
  });

  it("refuses a different past date", async () => {
    fake.respond("items", current({ due_date: "2026-01-20" }));
    fake.respond("items", { data: [] });

    expect(await updateItem(ITEM_ID, input({ dueDate: "2026-02-01" }))).toEqual({
      ok: false,
      error: DUE_DATE_MESSAGES.past,
    });
  });

  it("says the item is gone when the database updates no row", async () => {
    fake.respond("items", current());
    fake.respond("items", { data: [] });
    fake.respond("items", { data: [] });

    expect(await updateItem(ITEM_ID, input())).toEqual({
      ok: false,
      error: ACTION_MESSAGES.itemMissing,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("setItemCompleted", () => {
  it("marks an item done", async () => {
    fake.respond("items", { data: [{ id: ITEM_ID }] });

    expect(await setItemCompleted(ITEM_ID, true)).toEqual({ ok: true });
    const [update] = fake.writes("items", "update");
    expect(update.steps).toContainEqual(["update", { completed: true }]);
    expect(update.steps).toContainEqual(["eq", "id", ITEM_ID]);
  });

  it("marks an item not done", async () => {
    fake.respond("items", { data: [{ id: ITEM_ID }] });

    await setItemCompleted(ITEM_ID, false);

    expect(fake.writes("items", "update")[0].steps).toContainEqual([
      "update",
      { completed: false },
    ]);
  });

  it("refuses anything but true or false", async () => {
    expect(await setItemCompleted(ITEM_ID, "yes" as never)).toEqual({
      ok: false,
      error: ACTION_MESSAGES.invalidRequest,
    });
    expect(fake.queries).toHaveLength(0);
  });

  it("says the item is gone when no row was changed, e.g. someone else's item", async () => {
    fake.respond("items", { data: [] });

    expect(await setItemCompleted(ITEM_ID, true)).toEqual({
      ok: false,
      error: ACTION_MESSAGES.itemMissing,
    });
  });
});

describe("deleteItem", () => {
  it("deletes exactly that item", async () => {
    expect(await deleteItem(ITEM_ID)).toEqual({ ok: true });

    const [query] = fake.writes("items", "delete");
    expect(query.steps).toEqual([["delete"], ["eq", "id", ITEM_ID]]);
    expect(revalidatePath).toHaveBeenCalledWith("/lists", "layout");
  });

  it("reports a database failure", async () => {
    fake.respond("items", { error: { message: "boom" } });

    expect(await deleteItem(ITEM_ID)).toEqual({ ok: false, error: ACTION_MESSAGES.saveFailed });
  });
});

describe("clearCompletedItems", () => {
  it("deletes only the done items of that list", async () => {
    expect(await clearCompletedItems(LIST_ID)).toEqual({ ok: true });

    const [query] = fake.writes("items", "delete");
    expect(query.steps).toEqual([
      ["delete"],
      ["eq", "list_id", LIST_ID],
      ["eq", "completed", true],
    ]);
  });
});
