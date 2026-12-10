/**
 * Reading lists and items from Supabase, and turning database rows into the
 * shapes the UI uses.
 *
 * Every query runs with the signed-in user's session, so Row Level Security
 * limits the results to that user's own rows. Nothing here filters by user id
 * on trust: the database enforces it.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { List, Task } from "./types";
import { isUuid, normalizePriority } from "./validation";

export const ITEM_COLUMNS = "id, title, completed, priority, due_date, created_at";

export interface ItemRow {
  id: string;
  title: string;
  completed: boolean;
  priority: string;
  due_date: string | null;
  created_at: string;
}

export interface ListRow {
  id: string;
  name: string;
  created_at: string;
  /** The embedded count of open items: `[{ count: 3 }]`. */
  items?: { count: number }[] | null;
}

export function rowToTask(row: ItemRow): Task {
  return {
    id: row.id,
    title: row.title,
    completed: row.completed,
    priority: normalizePriority(row.priority),
    dueDate: row.due_date,
    createdAt: row.created_at,
  };
}

export function rowToList(row: ListRow): List {
  return {
    id: row.id,
    name: row.name,
    openCount: row.items?.[0]?.count ?? 0,
    createdAt: row.created_at,
  };
}

/** The user's lists, newest first, each with its number of open items. */
export async function getLists(supabase: SupabaseClient): Promise<List[]> {
  const { data, error } = await supabase
    .from("lists")
    .select("id, name, created_at, items(count)")
    .eq("items.completed", false)
    .order("created_at", { ascending: false });

  if (error) throw new Error("Could not load your lists.");
  return ((data ?? []) as unknown as ListRow[]).map(rowToList);
}

/** One list, or `null` when it doesn't exist or belongs to someone else. */
export async function getList(
  supabase: SupabaseClient,
  id: string,
): Promise<Pick<List, "id" | "name"> | null> {
  if (!isUuid(id)) return null;

  const { data, error } = await supabase
    .from("lists")
    .select("id, name")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error("Could not load this list.");
  return data as Pick<List, "id" | "name"> | null;
}

/** The items in a list, newest first. */
export async function getItems(supabase: SupabaseClient, listId: string): Promise<Task[]> {
  const { data, error } = await supabase
    .from("items")
    .select(ITEM_COLUMNS)
    .eq("list_id", listId)
    .order("created_at", { ascending: false });

  if (error) throw new Error("Could not load the items in this list.");
  return ((data ?? []) as unknown as ItemRow[]).map(rowToTask);
}
