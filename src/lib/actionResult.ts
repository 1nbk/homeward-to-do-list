/** What every Server Action that changes lists or items reports back. */
export type ActionResult = { ok: true } | { ok: false; error: string };

export const ACTION_MESSAGES = {
  saveFailed: "We couldn't reach the server. Check your connection and try again.",
  invalidRequest: "That request wasn't valid. Reload the page and try again.",
  listMissing: "This list no longer exists. Reload the page.",
  itemMissing: "This item no longer exists. Reload the page.",
} as const;

export const ok: ActionResult = { ok: true };

export function fail(error: string): ActionResult {
  return { ok: false, error };
}
