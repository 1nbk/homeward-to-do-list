import { describe, expect, it } from "vitest";

import {
  COUNTER_THRESHOLD,
  DEFAULT_PRIORITY,
  DUE_DATE_MESSAGES,
  getTitleCounter,
  isDuplicateTitle,
  isPastDate,
  isPriority,
  normalizePriority,
  normalizeTitle,
  parseStoredTasks,
  sanitizeStoredTask,
  TITLE_MAX_LENGTH,
  TITLE_MESSAGES,
  titleLength,
  validateDueDate,
  validateTask,
  validateTitle,
} from "@/lib/validation";
import { makeTask } from "@/test/factories";

const TODAY = "2026-03-10";
const YESTERDAY = "2026-03-09";
const TOMORROW = "2026-03-11";

const chars = (count: number) => "a".repeat(count);

describe("normalizeTitle", () => {
  it("trims surrounding whitespace", () => {
    expect(normalizeTitle("  Buy milk \n")).toBe("Buy milk");
  });

  it("collapses repeated internal spaces", () => {
    expect(normalizeTitle("Buy    oat   milk")).toBe("Buy oat milk");
  });

  it("collapses tabs and line breaks too", () => {
    expect(normalizeTitle("Buy\t\toat\n milk")).toBe("Buy oat milk");
  });

  it.each(["", " ", "     ", "\t\n"])("turns %j into an empty string", (raw) => {
    expect(normalizeTitle(raw)).toBe("");
  });
});

describe("titleLength", () => {
  it("counts an emoji as one character", () => {
    expect(titleLength("ok 👍")).toBe(4);
  });
});

describe("validateTitle", () => {
  it("accepts a normal title and returns it cleaned up", () => {
    expect(validateTitle("  Call   the  bank ")).toEqual({ ok: true, value: "Call the bank" });
  });

  it.each(["", "   ", "\n\t "])("rejects an empty title (%j)", (raw) => {
    expect(validateTitle(raw)).toEqual({ ok: false, error: TITLE_MESSAGES.required });
  });

  it("accepts exactly 200 characters", () => {
    const result = validateTitle(chars(TITLE_MAX_LENGTH));
    expect(result).toEqual({ ok: true, value: chars(200) });
  });

  it("rejects 201 characters", () => {
    expect(validateTitle(chars(TITLE_MAX_LENGTH + 1))).toEqual({
      ok: false,
      error: TITLE_MESSAGES.tooLong,
    });
  });

  it("measures the length after trimming and collapsing spaces", () => {
    const padded = `   ${chars(100)}     ${chars(99)}   `;
    expect(padded.length).toBeGreaterThan(TITLE_MAX_LENGTH);
    expect(validateTitle(padded)).toEqual({
      ok: true,
      value: `${chars(100)} ${chars(99)}`,
    });
  });

  describe("duplicates", () => {
    const tasks = [
      makeTask({ id: "active", title: "Buy milk" }),
      makeTask({ id: "done", title: "Pay rent", completed: true }),
    ];

    it("rejects the same text as an active task", () => {
      expect(validateTitle("Buy milk", { tasks })).toEqual({
        ok: false,
        error: TITLE_MESSAGES.duplicate,
      });
    });

    it("ignores case and spacing when comparing", () => {
      expect(validateTitle("  BUY    MILK ", { tasks }).ok).toBe(false);
    });

    it("allows the same text as a completed task", () => {
      expect(validateTitle("Pay rent", { tasks })).toEqual({ ok: true, value: "Pay rent" });
    });

    it("lets a task keep its own title while being edited", () => {
      expect(validateTitle("Buy milk", { tasks, excludeId: "active" }).ok).toBe(true);
    });

    it("still rejects another task's title while editing", () => {
      expect(validateTitle("buy milk", { tasks, excludeId: "done" }).ok).toBe(false);
    });

    it("allows a title that only contains another one", () => {
      expect(validateTitle("Buy milk and eggs", { tasks }).ok).toBe(true);
    });

    it("reports 'required' before anything else", () => {
      expect(validateTitle("  ", { tasks })).toEqual({
        ok: false,
        error: TITLE_MESSAGES.required,
      });
    });
  });
});

describe("isDuplicateTitle", () => {
  it("is false for an empty list", () => {
    expect(isDuplicateTitle("Anything", [])).toBe(false);
  });
});

describe("getTitleCounter", () => {
  it("stays hidden while there is plenty of room", () => {
    const counter = getTitleCounter("Short");
    expect(counter).toMatchObject({ length: 5, remaining: 195, visible: false, overLimit: false });
    expect(counter.announcement).toBe("");
  });

  it("is hidden one character before the threshold", () => {
    expect(getTitleCounter(chars(TITLE_MAX_LENGTH - COUNTER_THRESHOLD - 1)).visible).toBe(false);
  });

  it("appears at the threshold and says how much is left", () => {
    const counter = getTitleCounter(chars(TITLE_MAX_LENGTH - COUNTER_THRESHOLD));
    expect(counter).toMatchObject({ length: 180, remaining: 20, visible: true, overLimit: false });
    expect(counter.announcement).toBe("20 characters left.");
  });

  it("does not announce on every keystroke", () => {
    expect(getTitleCounter(chars(185)).announcement).toBe("");
    expect(getTitleCounter(chars(190)).announcement).toBe("10 characters left.");
  });

  it("is at the limit, but not over it, at exactly 200", () => {
    const counter = getTitleCounter(chars(200));
    expect(counter).toMatchObject({ remaining: 0, visible: true, overLimit: false });
    expect(counter.announcement).toBe("Character limit reached.");
  });

  it("is over the limit at 201", () => {
    const counter = getTitleCounter(chars(201));
    expect(counter).toMatchObject({ length: 201, remaining: -1, visible: true, overLimit: true });
    expect(counter.announcement).toBe("Over the 200 character limit.");
  });

  it("counts the cleaned-up text, not the raw input", () => {
    expect(getTitleCounter(`  ${chars(10)}    ${chars(10)}  `).length).toBe(21);
  });
});

describe("isPastDate", () => {
  it("is true for yesterday and false for today and tomorrow", () => {
    expect(isPastDate(YESTERDAY, TODAY)).toBe(true);
    expect(isPastDate(TODAY, TODAY)).toBe(false);
    expect(isPastDate(TOMORROW, TODAY)).toBe(false);
  });

  it("is false when today is not known", () => {
    expect(isPastDate(YESTERDAY, null)).toBe(false);
  });
});

describe("validateDueDate", () => {
  const context = { today: TODAY };

  it.each([null, undefined, "", "   "])("treats %j as no due date", (raw) => {
    expect(validateDueDate(raw, context)).toEqual({ ok: true, value: null });
  });

  it("accepts today", () => {
    expect(validateDueDate(TODAY, context)).toEqual({ ok: true, value: TODAY });
  });

  it("accepts a future date", () => {
    expect(validateDueDate("2031-01-01", context)).toEqual({ ok: true, value: "2031-01-01" });
  });

  it("rejects yesterday", () => {
    expect(validateDueDate(YESTERDAY, context)).toEqual({
      ok: false,
      error: DUE_DATE_MESSAGES.past,
    });
  });

  it.each(["2026-02-30", "2026-13-01", "10/03/2026", "tomorrow", "2026-3-9"])(
    "rejects %j as not a valid date",
    (raw) => {
      expect(validateDueDate(raw, context)).toEqual({
        ok: false,
        error: DUE_DATE_MESSAGES.invalid,
      });
    },
  );

  it("rejects a partly typed date", () => {
    expect(validateDueDate("", { today: TODAY, incomplete: true })).toEqual({
      ok: false,
      error: DUE_DATE_MESSAGES.invalid,
    });
  });

  it("skips the past check when today is not known", () => {
    expect(validateDueDate(YESTERDAY, { today: null }).ok).toBe(true);
  });

  describe("when editing", () => {
    it("lets an overdue task keep its past date", () => {
      expect(validateDueDate("2026-01-15", { today: TODAY, original: "2026-01-15" })).toEqual({
        ok: true,
        value: "2026-01-15",
      });
    });

    it("rejects changing to a different past date", () => {
      expect(validateDueDate(YESTERDAY, { today: TODAY, original: "2026-01-15" })).toEqual({
        ok: false,
        error: DUE_DATE_MESSAGES.past,
      });
    });

    it("rejects a past date on a task that had none", () => {
      expect(validateDueDate(YESTERDAY, { today: TODAY, original: null }).ok).toBe(false);
    });

    it("allows clearing or moving the date forward", () => {
      expect(validateDueDate("", { today: TODAY, original: "2026-01-15" }).ok).toBe(true);
      expect(validateDueDate(TOMORROW, { today: TODAY, original: "2026-01-15" }).ok).toBe(true);
    });
  });
});

describe("priority", () => {
  it.each(["low", "medium", "high"] as const)("accepts %s", (value) => {
    expect(isPriority(value)).toBe(true);
    expect(normalizePriority(value)).toBe(value);
  });

  it.each(["urgent", "HIGH", "", null, undefined, 3, {}])(
    "falls back to medium for %j",
    (value) => {
      expect(isPriority(value)).toBe(false);
      expect(normalizePriority(value)).toBe("medium");
    },
  );

  it("uses medium as the default", () => {
    expect(DEFAULT_PRIORITY).toBe("medium");
  });
});

describe("validateTask", () => {
  const context = { today: TODAY, tasks: [makeTask({ title: "Existing" })] };

  it("returns clean values when everything is valid", () => {
    expect(
      validateTask({ title: "  New   task ", dueDate: TOMORROW, priority: "high" }, context),
    ).toEqual({
      valid: true,
      values: { title: "New task", dueDate: TOMORROW, priority: "high" },
      errors: {},
    });
  });

  it("turns an empty date into null and an unknown priority into medium", () => {
    const result = validateTask({ title: "x", dueDate: "", priority: "urgent" }, context);
    expect(result).toMatchObject({
      valid: true,
      values: { dueDate: null, priority: "medium" },
    });
  });

  it("reports every invalid field at once", () => {
    expect(validateTask({ title: " ", dueDate: YESTERDAY, priority: "low" }, context)).toEqual({
      valid: false,
      errors: { title: TITLE_MESSAGES.required, dueDate: DUE_DATE_MESSAGES.past },
    });
  });

  it("reports only the field that is wrong", () => {
    expect(validateTask({ title: "existing", dueDate: TODAY, priority: "low" }, context)).toEqual({
      valid: false,
      errors: { title: TITLE_MESSAGES.duplicate },
    });
  });
});

describe("sanitizeStoredTask", () => {
  it("accepts a well-formed task", () => {
    const task = makeTask({ dueDate: "2026-06-01", priority: "high" });
    expect(sanitizeStoredTask(task)).toEqual(task);
  });

  it("accepts a task whose due date has passed", () => {
    expect(sanitizeStoredTask(makeTask({ dueDate: "2001-01-01" }))).not.toBeNull();
  });

  it("repairs an unknown priority to medium", () => {
    expect(sanitizeStoredTask({ ...makeTask(), priority: "urgent" })?.priority).toBe("medium");
    expect(sanitizeStoredTask({ ...makeTask(), priority: undefined })?.priority).toBe("medium");
  });

  it("cleans up the spacing of a stored title", () => {
    expect(sanitizeStoredTask(makeTask({ title: "  Too   many spaces " }))?.title).toBe(
      "Too many spaces",
    );
  });

  it("drops properties it does not know", () => {
    expect(sanitizeStoredTask({ ...makeTask({ id: "x" }), extra: "<script>" })).not.toHaveProperty(
      "extra",
    );
  });

  it.each([
    ["null", null],
    ["a string", "task"],
    ["a number", 7],
    ["an array", []],
    ["a missing id", { ...makeTask(), id: undefined }],
    ["an empty id", makeTask({ id: "" })],
    ["a numeric id", { ...makeTask(), id: 5 }],
    ["a missing title", { ...makeTask(), title: undefined }],
    ["a blank title", makeTask({ title: "   " })],
    ["a title over 200 characters", makeTask({ title: chars(201) })],
    ["a non-boolean completed", { ...makeTask(), completed: "yes" }],
    ["an impossible due date", makeTask({ dueDate: "2026-02-30" })],
    ["a due date in the wrong format", makeTask({ dueDate: "01/02/2026" })],
    ["a missing due date", { ...makeTask(), dueDate: undefined }],
    ["a non-string createdAt", { ...makeTask(), createdAt: 123 }],
  ])("skips %s", (_label, value) => {
    expect(sanitizeStoredTask(value)).toBeNull();
  });

  it("keeps a title of exactly 200 characters", () => {
    expect(sanitizeStoredTask(makeTask({ title: chars(200) }))).not.toBeNull();
  });
});

describe("parseStoredTasks", () => {
  it("returns an empty list when nothing is stored", () => {
    expect(parseStoredTasks(null)).toEqual([]);
  });

  it.each(["{not json", "", "[{", "undefined", "<html>"])(
    "returns an empty list for corrupted JSON (%j)",
    (raw) => {
      expect(parseStoredTasks(raw)).toEqual([]);
    },
  );

  it.each(['{"tasks":[]}', '"hello"', "42", "null", "true"])(
    "returns an empty list for the wrong shape (%s)",
    (raw) => {
      expect(parseStoredTasks(raw)).toEqual([]);
    },
  );

  it("skips bad entries and keeps the valid ones, in order", () => {
    const first = makeTask({ title: "Keep me" });
    const second = makeTask({ title: "Me too", completed: true });
    const raw = JSON.stringify([
      first,
      { id: "x" },
      null,
      "junk",
      7,
      makeTask({ title: "" }),
      second,
    ]);
    expect(parseStoredTasks(raw)).toEqual([first, second]);
  });

  it("skips entries that repeat an id", () => {
    const first = makeTask({ id: "same", title: "First" });
    const second = makeTask({ id: "same", title: "Second" });
    expect(parseStoredTasks(JSON.stringify([first, second]))).toEqual([first]);
  });

  it("never throws, whatever it is given", () => {
    const inputs = ["[[[[", "[null,null]", '[{"id":{}}]', "\u0000", "[1e999]"];
    for (const raw of inputs) {
      expect(() => parseStoredTasks(raw)).not.toThrow();
    }
  });
});
