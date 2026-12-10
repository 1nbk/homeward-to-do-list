/**
 * Helpers for calendar dates stored as `YYYY-MM-DD` strings.
 *
 * Due dates are whole days with no time or time zone, which is exactly what
 * `<input type="date">` produces. Keeping them as strings avoids the classic
 * off-by-one-day bugs of round-tripping through UTC, and lets two dates be
 * compared with plain string comparison.
 */

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseParts(value: string): [number, number, number] | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** True for a real calendar date written as `YYYY-MM-DD`. */
export function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const parts = parseParts(value);
  if (!parts) return false;
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  // `new Date(2026, 1, 31)` silently rolls over to March, so check it stuck.
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/** Formats a `Date` as `YYYY-MM-DD` in the local time zone. */
export function toDateString(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The earliest date the server accepts as "not in the past".
 *
 * The server does not know the user's time zone, and somewhere in the world it
 * is still yesterday by the server's (UTC) clock. So the server allows one day
 * of slack; the form in the browser applies the exact rule for the user.
 */
export function earliestServerDueDate(now: Date): string {
  return new Date(now.getTime() - DAY_MS).toISOString().slice(0, 10);
}

/** Human-readable form of a `YYYY-MM-DD` date, e.g. "Jan 15, 2030". */
export function formatDueDate(value: string, locale?: string): string {
  const parts = parseParts(value);
  if (!parts || !isValidDateString(value)) return value;
  const [year, month, day] = parts;
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}
