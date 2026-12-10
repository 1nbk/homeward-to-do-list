import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createList, deleteList, renameList } from "@/app/actions/lists";
import { ACTION_MESSAGES } from "@/lib/actionResult";
import { LIST_NAME_MESSAGES } from "@/lib/validation";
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

beforeEach(() => {
  fake = createFakeSupabase();
  vi.mocked(revalidatePath).mockClear();
});

describe("every list action", () => {
  it("refuses a signed-out caller before touching the database", async () => {
    fake = createFakeSupabase(null);

    await expect(createList({ id: LIST_ID, name: "Groceries" })).rejects.toThrow(
      "REDIRECT /login",
    );
    await expect(renameList(LIST_ID, "Groceries")).rejects.toThrow("REDIRECT /login");
    await expect(deleteList(LIST_ID)).rejects.toThrow("REDIRECT /login");

    expect(fake.queries).toHaveLength(0);
  });

  it("refuses ids that are not UUIDs before touching the database", async () => {
    const invalid = { ok: false, error: ACTION_MESSAGES.invalidRequest };

    expect(await createList({ id: "nope", name: "Groceries" })).toEqual(invalid);
    expect(await renameList("nope", "Groceries")).toEqual(invalid);
    expect(await deleteList("nope")).toEqual(invalid);

    expect(fake.queries).toHaveLength(0);
  });
});

describe("createList", () => {
  it("saves the list for the signed-in user with a cleaned-up name", async () => {
    const result = await createList({ id: LIST_ID, name: "  Holiday   plans " });

    expect(result).toEqual({ ok: true });
    const [insert] = fake.writes("lists", "insert");
    expect(insert.steps).toEqual([
      ["insert", { id: LIST_ID, user_id: TEST_USER.id, name: "Holiday plans" }],
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/lists", "layout");
  });

  it.each([
    ["an empty name", "   ", LIST_NAME_MESSAGES.required],
    ["a name over 100 characters", "a".repeat(101), LIST_NAME_MESSAGES.tooLong],
  ])("refuses %s even if the browser check was skipped", async (_name, name, error) => {
    expect(await createList({ id: LIST_ID, name })).toEqual({ ok: false, error });
    expect(fake.queries).toHaveLength(0);
  });

  it("refuses a name that is not text", async () => {
    expect(await createList({ id: LIST_ID, name: { $ne: "" } as never })).toEqual({
      ok: false,
      error: ACTION_MESSAGES.invalidRequest,
    });
  });

  it("accepts a name of exactly 100 characters", async () => {
    expect(await createList({ id: LIST_ID, name: "a".repeat(100) })).toEqual({ ok: true });
  });

  it("reports a failure when the database refuses the row", async () => {
    fake.respond("lists", { error: { message: "violates row-level security policy" } });

    expect(await createList({ id: LIST_ID, name: "Groceries" })).toEqual({
      ok: false,
      error: ACTION_MESSAGES.saveFailed,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("renameList", () => {
  it("saves the new name on exactly that list", async () => {
    fake.respond("lists", { data: [{ id: LIST_ID }] });

    expect(await renameList(LIST_ID, " Food  shop ")).toEqual({ ok: true });
    const [update] = fake.writes("lists", "update");
    expect(update.steps).toContainEqual(["update", { name: "Food shop" }]);
    expect(update.steps).toContainEqual(["eq", "id", LIST_ID]);
  });

  it("refuses an empty name", async () => {
    expect(await renameList(LIST_ID, "")).toEqual({
      ok: false,
      error: LIST_NAME_MESSAGES.required,
    });
    expect(fake.queries).toHaveLength(0);
  });

  it("says the list is gone when no row was changed, e.g. someone else's list", async () => {
    fake.respond("lists", { data: [] });

    expect(await renameList(LIST_ID, "Mine now")).toEqual({
      ok: false,
      error: ACTION_MESSAGES.listMissing,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("deleteList", () => {
  it("deletes exactly that list", async () => {
    expect(await deleteList(LIST_ID)).toEqual({ ok: true });

    const [query] = fake.writes("lists", "delete");
    expect(query.steps).toEqual([["delete"], ["eq", "id", LIST_ID]]);
    expect(revalidatePath).toHaveBeenCalledWith("/lists", "layout");
  });

  it("reports a database failure", async () => {
    fake.respond("lists", { error: { message: "boom" } });

    expect(await deleteList(LIST_ID)).toEqual({ ok: false, error: ACTION_MESSAGES.saveFailed });
  });
});
