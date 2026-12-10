/**
 * Creates a UUID for a new list or item.
 *
 * The id is made in the browser so the new row can be shown straight away and
 * saved under the same id. `crypto.randomUUID` only exists in secure contexts
 * (HTTPS and localhost), so there is a fallback for plain-HTTP previews on a
 * local network. The database only accepts UUIDs, so the fallback makes one too.
 */
export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === "x" ? random : (random % 4) + 8).toString(16);
  });
}
