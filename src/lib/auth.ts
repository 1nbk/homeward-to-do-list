import { redirect } from "next/navigation";
import { cache } from "react";

import { LOGIN_PATH } from "./routes";
import { createClient } from "./supabase/server";

/**
 * The signed-in user for this request, or `null`.
 *
 * `getUser` asks Supabase to verify the session token, so a forged or expired
 * cookie counts as signed out. The result is shared by everything rendered
 * for the same request.
 */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
});

/**
 * For pages and actions that need a signed-in user. Anyone else is sent to
 * the log in page and nothing after this call runs.
 */
export async function requireUser() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);
  return { supabase, user };
}
