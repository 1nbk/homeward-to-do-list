/**
 * A stand-in for the Supabase client, so the Server Actions can be tested
 * without a Supabase project or a network.
 *
 * It records every query as the list of builder calls that made it
 * (`.from("items").update({...}).eq("id", id)`), and answers each query with
 * the next result queued for that table, or `{ data: null, error: null }`.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { vi } from "vitest";

export interface QueryResult {
  data?: unknown;
  error?: { message: string; code?: string } | null;
}

/** One recorded builder call: its name and arguments. */
export type Step = [method: string, ...args: unknown[]];

export interface RecordedQuery {
  table: string;
  steps: Step[];
}

export interface FakeUser {
  id: string;
  email: string;
}

/** The shape of `signInWithPassword` and `signUp`, as far as the app uses them. */
type AuthCall = (credentials: {
  email: string;
  password: string;
}) => Promise<{ data: unknown; error: unknown }>;

export const TEST_USER: FakeUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "person@example.com",
};

export function createFakeSupabase(user: FakeUser | null = TEST_USER) {
  const queries: RecordedQuery[] = [];
  const queued = new Map<string, QueryResult[]>();

  function from(table: string) {
    const query: RecordedQuery = { table, steps: [] };
    queries.push(query);

    const builder: Record<string, unknown> = {};
    const chain = new Proxy(builder, {
      get(_target, property) {
        if (property === "then") {
          // Awaiting the builder runs the query.
          return (resolve: (value: unknown) => void) => {
            const next = queued.get(table)?.shift() ?? {};
            resolve({ data: next.data ?? null, error: next.error ?? null });
          };
        }
        return (...args: unknown[]) => {
          query.steps.push([String(property), ...args]);
          return chain;
        };
      },
    });
    return chain;
  }

  const auth = {
    getUser: vi.fn(async () => ({ data: { user }, error: null })),
    signInWithPassword: vi.fn<AuthCall>(async () => ({ data: {}, error: null })),
    signUp: vi.fn<AuthCall>(async () => ({
      data: { user: { identities: [{}] }, session: {} },
      error: null,
    })),
    signOut: vi.fn(async () => ({ error: null })),
  };

  return {
    /** Pass this wherever a `SupabaseClient` is expected. */
    client: { from, auth } as unknown as SupabaseClient,
    auth,
    queries,
    /** Queues the answer to the next query on `table`. */
    respond(table: string, result: QueryResult) {
      queued.set(table, [...(queued.get(table) ?? []), result]);
    },
    /** The queries that wrote to `table` with the given method. */
    writes(table: string, method: "insert" | "update" | "delete"): RecordedQuery[] {
      return queries.filter(
        (query) => query.table === table && query.steps.some(([name]) => name === method),
      );
    },
  };
}

export type FakeSupabase = ReturnType<typeof createFakeSupabase>;