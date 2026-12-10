/**
 * Which pages need a signed-in user, as pure functions so the rule can be
 * tested without a server.
 */

export const LOGIN_PATH = "/login";
export const SIGNUP_PATH = "/signup";
/** Where a signed-in user lands. */
export const HOME_PATH = "/lists";

const AUTH_PAGES: readonly string[] = [LOGIN_PATH, SIGNUP_PATH];

/** The log in and sign up pages: the only pages a signed-out visitor may see. */
export function isAuthPage(pathname: string): boolean {
  return AUTH_PAGES.includes(pathname);
}

/**
 * Decides where a request should be sent instead of the page it asked for.
 * Returns the new path, or `null` to let the request through.
 *
 * - Signed out: everything except log in and sign up goes to log in.
 * - Signed in: log in, sign up and the bare home page go to the lists.
 */
export function getAuthRedirect(pathname: string, signedIn: boolean): string | null {
  if (!signedIn) return isAuthPage(pathname) ? null : LOGIN_PATH;
  if (isAuthPage(pathname) || pathname === "/") return HOME_PATH;
  return null;
}
