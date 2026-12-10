/**
 * The only place the Supabase settings are read.
 *
 * Both values come from environment variables and nothing else. They are read
 * when a request needs them, not when the file is loaded, so the app can be
 * built (and its tests run) on a machine that has no Supabase project.
 *
 * The anon key is safe to expose: on its own it can do nothing, because every
 * table is protected by Row Level Security. The service-role key bypasses
 * those rules and is never used anywhere in this app.
 */

export interface SupabaseEnv {
  url: string;
  anonKey: string;
}

export function getSupabaseEnv(): SupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase is not configured. Copy .env.example to .env.local and set " +
        "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }
  return { url, anonKey };
}
