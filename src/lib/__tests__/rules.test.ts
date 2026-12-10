import { describe, expect, it } from "vitest";

import { AUTH_MESSAGES, describeAuthError } from "@/lib/authErrors";
import { getItems, getList, getLists, rowToList, rowToTask } from "@/lib/data";
import { earliestServerDueDate } from "@/lib/dates";
import { createId } from "@/lib/id";
import { getAuthRedirect, isAuthPage } from "@/lib/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { formatOpenCount, sortTasks } from "@/lib/tasks";
import {
  CREDENTIAL_MESSAGES,
  isUuid,
  LIST_NAME_MESSAGES,
  validateCredentials,
  validateListName,
} from "@/lib/validation";
import { makeTask, uuid } from "@/test/factories";
import { createFakeSupabase } from "@/test/fakeSupabase";

describe("validateListName", () => {
  it("trims the name and collapses repeated spaces", () => {
    expect(validateListName("  Holiday   plans ")).toEqual({ ok: true, value: "Holiday plans" });
  });

  it("requires a name", () => {
    expect(validateListName(" \n ")).toEqual({ ok: false, error: LIST_NAME_MESSAGES.required });
  });

  it("allows 100 characters and refuses 101", () => {
    expect(validateListName("a".repeat(100)).ok).toBe(true);
    expect(validateListName("a".repeat(101))).toEqual({
      ok: false,
      error: LIST_NAME_MESSAGES.tooLong,
    });
  });
});

describe("validateCredentials", () => {
  const valid = { email: "person@example.com", password: "12345678" };

  it("accepts a valid email and password and trims the email", () => {
    expect(validateCredentials({ ...valid, email: " person@example.com " }, "signup")).toEqual({
      valid: true,
      values: valid,
      errors: {},
    });
  });

  it("reports both fields when both are empty", () => {
    expect(validateCredentials({ email: "", password: "" }, "login")).toEqual({
      valid: false,
      errors: {
        email: CREDENTIAL_MESSAGES.emailRequired,
        password: CREDENTIAL_MESSAGES.passwordRequired,
      },
    });
  });

  it.each(["person", "person@", "@example.com", "person@example", "a b@example.com"])(
    "refuses %s as an email",
    (email) => {
      expect(validateCredentials({ ...valid, email }, "login")).toEqual({
        valid: false,
        errors: { email: CREDENTIAL_MESSAGES.emailInvalid },
      });
    },
  );

  it("requires 8 characters for a new password", () => {
    expect(validateCredentials({ ...valid, password: "1234567" }, "signup")).toEqual({
      valid: false,
      errors: { password: CREDENTIAL_MESSAGES.passwordTooShort },
    });
    expect(validateCredentials({ ...valid, password: "12345678" }, "signup").valid).toBe(true);
  });

  it("does not check the length of an existing password", () => {
    expect(validateCredentials({ ...valid, password: "abc" }, "login").valid).toBe(true);
  });

  it("keeps spaces in the password", () => {
    const result = validateCredentials({ ...valid, password: "  spaced  " }, "signup");
    expect(result.valid && result.values.password).toBe("  spaced  ");
  });
});

describe("isUuid", () => {
  it("accepts UUIDs, including the ones the app creates", () => {
    expect(isUuid(uuid(7))).toBe(true);
    expect(isUuid(createId())).toBe(true);
  });

  it.each(["", "task-1", "1 or 1=1", `${uuid(1)}; drop table items`, null, 42])(
    "refuses %s",
    (value) => {
      expect(isUuid(value)).toBe(false);
    },
  );
});

describe("sortTasks", () => {
  it("moves done items below open ones and keeps each group's order", () => {
    const a = makeTask({ title: "a" });
    const b = makeTask({ title: "b", completed: true });
    const c = makeTask({ title: "c" });
    const d = makeTask({ title: "d", completed: true });

    expect(sortTasks([a, b, c, d]).map((task) => task.title)).toEqual(["a", "c", "b", "d"]);
  });

  it("does not change the list it was given", () => {
    const tasks = [makeTask({ completed: true }), makeTask()];
    const copy = [...tasks];

    sortTasks(tasks);

    expect(tasks).toEqual(copy);
  });
});

describe("formatOpenCount", () => {
  it("describes how many items are open", () => {
    expect(formatOpenCount(0)).toBe("0 open");
    expect(formatOpenCount(3)).toBe("3 open");
  });
});

describe("earliestServerDueDate", () => {
  it("is the day before the server's UTC date", () => {
    expect(earliestServerDueDate(new Date("2026-03-10T12:00:00.000Z"))).toBe("2026-03-09");
    expect(earliestServerDueDate(new Date("2026-03-01T00:30:00.000Z"))).toBe("2026-02-28");
  });
});

describe("route protection", () => {
  it("only treats log in and sign up as public", () => {
    expect(isAuthPage("/login")).toBe(true);
    expect(isAuthPage("/signup")).toBe(true);
    expect(isAuthPage("/lists")).toBe(false);
    expect(isAuthPage("/login/extra")).toBe(false);
  });

  it.each(["/", "/lists", `/lists/${uuid(1)}`, "/anything-else"])(
    "sends a signed-out visitor from %s to log in",
    (pathname) => {
      expect(getAuthRedirect(pathname, false)).toBe("/login");
    },
  );

  it("lets a signed-out visitor see log in and sign up", () => {
    expect(getAuthRedirect("/login", false)).toBeNull();
    expect(getAuthRedirect("/signup", false)).toBeNull();
  });

  it("sends a signed-in user away from log in, sign up and the bare home page", () => {
    expect(getAuthRedirect("/login", true)).toBe("/lists");
    expect(getAuthRedirect("/signup", true)).toBe("/lists");
    expect(getAuthRedirect("/", true)).toBe("/lists");
  });

  it("lets a signed-in user reach their lists", () => {
    expect(getAuthRedirect("/lists", true)).toBeNull();
    expect(getAuthRedirect(`/lists/${uuid(1)}`, true)).toBeNull();
  });
});

describe("describeAuthError", () => {
  it.each([
    [{ code: "invalid_credentials" }, { form: AUTH_MESSAGES.wrongCredentials }],
    [{ message: "Invalid login credentials" }, { form: AUTH_MESSAGES.wrongCredentials }],
    [{ code: "user_already_exists" }, { email: AUTH_MESSAGES.emailTaken }],
    [{ code: "email_exists" }, { email: AUTH_MESSAGES.emailTaken }],
    [{ message: "User already registered" }, { email: AUTH_MESSAGES.emailTaken }],
    [{ code: "weak_password" }, { password: AUTH_MESSAGES.weakPassword }],
    [{ code: "over_request_rate_limit" }, { form: AUTH_MESSAGES.rateLimited }],
    [{ code: "over_email_send_rate_limit" }, { form: AUTH_MESSAGES.rateLimited }],
    [{ status: 429 }, { form: AUTH_MESSAGES.rateLimited }],
    [{ code: "email_not_confirmed" }, { form: AUTH_MESSAGES.emailNotConfirmed }],
    [{ code: "email_address_invalid" }, { email: AUTH_MESSAGES.emailInvalid }],
    [{ code: "signup_disabled" }, { form: AUTH_MESSAGES.signupDisabled }],
    [{ code: "unexpected_failure", status: 500 }, { form: AUTH_MESSAGES.generic }],
    [{}, { form: AUTH_MESSAGES.generic }],
  ])("maps %j", (error, expected) => {
    expect(describeAuthError(error, "signup")).toEqual(expected);
  });

  it("never passes Supabase's own wording through", () => {
    const result = describeAuthError({ message: "pq: relation does not exist" }, "login");
    expect(result).toEqual({ form: AUTH_MESSAGES.generic });
  });
});

describe("getSupabaseEnv", () => {
  it("explains what to do when the environment variables are missing", () => {
    const saved = { ...process.env };
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    expect(() => getSupabaseEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);

    process.env = saved;
  });

  it("reads the URL and anon key from the environment", () => {
    const saved = { ...process.env };
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    expect(getSupabaseEnv()).toEqual({
      url: "https://example.supabase.co",
      anonKey: "anon-key",
    });

    process.env = saved;
  });
});

describe("reading from the database", () => {
  const itemRow = {
    id: uuid(2),
    title: "Buy milk",
    completed: true,
    priority: "high",
    due_date: "2026-03-12",
    created_at: "2026-03-01T10:00:00.000Z",
  };

  it("turns an item row into a task", () => {
    expect(rowToTask(itemRow)).toEqual({
      id: uuid(2),
      title: "Buy milk",
      completed: true,
      priority: "high",
      dueDate: "2026-03-12",
      createdAt: "2026-03-01T10:00:00.000Z",
    });
  });

  it("repairs an unknown priority to medium", () => {
    expect(rowToTask({ ...itemRow, priority: "urgent" }).priority).toBe("medium");
  });

  it("reads a list's open count, defaulting to zero", () => {
    const row = { id: uuid(1), name: "Groceries", created_at: "2026-03-01T10:00:00.000Z" };

    expect(rowToList({ ...row, items: [{ count: 4 }] }).openCount).toBe(4);
    expect(rowToList({ ...row, items: [] }).openCount).toBe(0);
    expect(rowToList(row).openCount).toBe(0);
  });

  it("loads lists newest first, counting only open items", async () => {
    const fake = createFakeSupabase();
    fake.respond("lists", {
      data: [{ id: uuid(1), name: "Groceries", created_at: "x", items: [{ count: 2 }] }],
    });

    const lists = await getLists(fake.client);

    expect(lists).toEqual([{ id: uuid(1), name: "Groceries", openCount: 2, createdAt: "x" }]);
    expect(fake.queries[0].steps).toEqual([
      ["select", "id, name, created_at, items(count)"],
      ["eq", "items.completed", false],
      ["order", "created_at", { ascending: false }],
    ]);
  });

  it("treats a list id that is not a UUID as not found, without a query", async () => {
    const fake = createFakeSupabase();

    expect(await getList(fake.client, "../../etc/passwd")).toBeNull();
    expect(fake.queries).toHaveLength(0);
  });

  it("returns null for a list the user can't see", async () => {
    const fake = createFakeSupabase();
    fake.respond("lists", { data: null });

    expect(await getList(fake.client, uuid(9))).toBeNull();
  });

  it("loads the items of one list", async () => {
    const fake = createFakeSupabase();
    fake.respond("items", { data: [itemRow] });

    const items = await getItems(fake.client, uuid(1));

    expect(items).toHaveLength(1);
    expect(fake.queries[0].steps).toContainEqual(["eq", "list_id", uuid(1)]);
  });

  it("throws instead of showing an empty page when a query fails", async () => {
    const fake = createFakeSupabase();
    fake.respond("lists", { error: { message: "boom" } });
    fake.respond("items", { error: { message: "boom" } });

    await expect(getLists(fake.client)).rejects.toThrow("Could not load your lists.");
    await expect(getItems(fake.client, uuid(1))).rejects.toThrow();
  });
});
