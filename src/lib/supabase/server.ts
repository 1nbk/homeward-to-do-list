import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

import { getSupabaseEnv } from "./env";

/**
 * A Supabase client for Server Components and Server Actions.
 *
 * The session lives in cookies. Every query made with this client carries the
 * signed-in user's token, so the database applies that user's Row Level
 * Security rules.
 */
export async function createClient() {
  // This must stay the first line. It tells Next.js that everything below
  // belongs to a real visit, never to a prerender or a link prefetch.
  //
  // Reading cookies is not enough on its own: with partial prefetching,
  // cookies are also available while Next.js prefetches a page, and the
  // Supabase client reads the clock (to check when the session expires), which
  // is not allowed there. It also means the settings below are only needed
  // when someone actually visits, so the app builds without them.
  await connection();

  const cookieStore = await cookies();
  const { url, anonKey } = getSupabaseEnv();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components can't write cookies. That is fine here: the
          // proxy refreshes the session cookie on every request.
        }
      },
    },
  });
}
