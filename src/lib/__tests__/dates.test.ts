import { describe, expect, it } from "vitest";

import { formatDueDate, isValidDateString, toDateString } from "@/lib/dates";

describe("isValidDateString", () => {
  it.each(["2026-01-01", "2024-02-29", "1999-12-31"])("accepts %s", (value) => {
    expect(isValidDateString(value)).toBe(true);
  });

  it.each([
    "2026-02-30",
    "2025-02-29",
    "2026-13-01",
    "2026-00-10",
    "2026-1-1",
    "01-01-2026",
    "2026-01-01T00:00:00Z",
    "",
    null,
    undefined,
    20260101,
  ])("rejects %j", (value) => {
    expect(isValidDateString(value)).toBe(false);
  });
});

describe("toDateString", () => {
  it("formats a local date with zero padding", () => {
    expect(toDateString(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toDateString(new Date(2026, 11, 31))).toBe("2026-12-31");
  });

  it("uses the local day, even late in the evening", () => {
    expect(toDateString(new Date(2026, 2, 10, 23, 59))).toBe("2026-03-10");
  });
});

describe("formatDueDate", () => {
  it("formats the same calendar day that was stored", () => {
    expect(formatDueDate("2030-01-15", "en-US")).toBe("Jan 15, 2030");
    expect(formatDueDate("2026-12-01", "en-US")).toBe("Dec 1, 2026");
  });

  it("returns the input unchanged when it is not a valid date", () => {
    expect(formatDueDate("soon", "en-US")).toBe("soon");
    expect(formatDueDate("2026-02-30", "en-US")).toBe("2026-02-30");
  });
});
