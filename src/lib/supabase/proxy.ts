import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getAuthRedirect } from "@/lib/routes";

import { getSupabaseEnv } from "./env";

/**
 * Runs before every page request (see `src/proxy.ts`).
 *
 * It does two jobs:
 * 1. Refreshes the session cookie when the access token is close to expiring,
 *    so a signed-in user stays signed in across page loads.
 * 2. Sends signed-out visitors to the log in page before any protected page
 *    is rendered, and sends signed-in users away from log in and sign up.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // `getUser` checks the token with Supabase; it does not just trust the cookie.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const destination = getAuthRedirect(request.nextUrl.pathname, user !== null);
  if (destination === null) return response;

  const target = request.nextUrl.clone();
  target.pathname = destination;
  target.search = "";
  const redirect = NextResponse.redirect(target);
  // Keep any refreshed session cookies on the redirect.
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}
