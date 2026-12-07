/**
 * Creates a unique id for a new task.
 *
 * `crypto.randomUUID` only exists in secure contexts (HTTPS and localhost),
 * so there is a fallback for plain-HTTP previews on a local network.
 */
export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
