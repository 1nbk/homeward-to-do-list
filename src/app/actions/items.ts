"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

import { ACTION_MESSAGES, fail, ok, type ActionResult } from "@/lib/actionResult";
import { requireUser } from "@/lib/auth";
import { ITEM_COLUMNS, rowToTask, type ItemRow } from "@/lib/data";
import { earliestServerDueDate } from "@/lib/dates";
import { HOME_PATH } from "@/lib/routes";
import type { Task } from "@/lib/types";
import { isUuid, validateTask, type TaskInput } from "@/lib/validation";

/*
 * Every action here follows the same three steps:
 * 1. `requireUser` - no signed-in user, no action.
 * 2. Validate the input again on the server with the same rules the form
 *    uses (`validateTask`); the browser is never trusted.
 * 3. Run the query with the user's own session, so Row Level Security has
 *    the final say on which rows can be touched.
 */

/** The fields of the add and edit forms, as sent by the browser. */
export interface ItemInput {
  title: string;
  dueDate: string | null;
  priority: string;
}

function refreshLists(): void {
  revalidatePath(HOME_PATH, "layout");
}

/** Copies only the expected fields, whatever shape the browser sent. */
function readItemInput(input: ItemInput): TaskInput {
  return {
    title: typeof input?.title === "string" ? input.title : "",
    dueDate: typeof input?.dueDate === "string" ? input.dueDate : null,
    priority: input?.priority,
  };
}

/** The list's current items, for the duplicate check. `null` when the query fails. */
async function loadItems(supabase: SupabaseClient, listId: string): Promise<Task[] | null> {
  const { data, error } = await supabase
    .from("items")
    .select(ITEM_COLUMNS)
    .eq("list_id", listId);
  if (error) return null;
  return ((data ?? []) as unknown as ItemRow[]).map(rowToTask);
}

export async function addItem(
  listId: string,
  input: ItemInput & { id: string },
): Promise<ActionResult> {
  const { supabase, user } = await requireUser();

  if (!isUuid(listId) || !isUuid(input?.id)) return fail(ACTION_MESSAGES.invalidRequest);

  const existing = await loadItems(supabase, listId);
  if (existing === null) return fail(ACTION_MESSAGES.saveFailed);

  const checked = validateTask(readItemInput(input), {
    tasks: existing,
    today: earliestServerDueDate(new Date()),
  });
  if (!checked.valid) {
    return fail(checked.errors.title ?? checked.errors.dueDate ?? ACTION_MESSAGES.invalidRequest);
  }

  const { error } = await supabase.from("items").insert({
    id: input.id,
    list_id: listId,
    user_id: user.id,
    title: checked.values.title,
    priority: checked.values.priority,
    due_date: checked.values.dueDate,
  });
  if (error) return fail(ACTION_MESSAGES.saveFailed);

  refreshLists();
  return ok;
}

export async function updateItem(id: string, input: ItemInput): Promise<ActionResult> {
  const { supabase } = await requireUser();

  if (!isUuid(id)) return fail(ACTION_MESSAGES.invalidRequest);

  const { data: current, error: findError } = await supabase
    .from("items")
    .select("id, list_id, due_date")
    .eq("id", id)
    .maybeSingle();
  if (findError) return fail(ACTION_MESSAGES.saveFailed);
  if (!current) return fail(ACTION_MESSAGES.itemMissing);

  const existing = await loadItems(supabase, current.list_id);
  if (existing === null) return fail(ACTION_MESSAGES.saveFailed);

  const checked = validateTask(readItemInput(input), {
    tasks: existing,
    excludeId: id,
    today: earliestServerDueDate(new Date()),
    // An overdue item may keep the date it already has.
    original: current.due_date,
  });
  if (!checked.valid) {
    return fail(checked.errors.title ?? checked.errors.dueDate ?? ACTION_MESSAGES.invalidRequest);
  }

  const { data, error } = await supabase
    .from("items")
    .update({
      title: checked.values.title,
      priority: checked.values.priority,
      due_date: checked.values.dueDate,
    })
    .eq("id", id)
    .select("id");
  if (error) return fail(ACTION_MESSAGES.saveFailed);
  if (!data || data.length === 0) return fail(ACTION_MESSAGES.itemMissing);

  refreshLists();
  return ok;
}

/** Marks an item done or not done. The wanted state is sent, so a repeat is harmless. */
export async function setItemCompleted(id: string, completed: boolean): Promise<ActionResult> {
  const { supabase } = await requireUser();

  if (!isUuid(id) || typeof completed !== "boolean") {
    return fail(ACTION_MESSAGES.invalidRequest);
  }

  const { data, error } = await supabase
    .from("items")
    .update({ completed })
    .eq("id", id)
    .select("id");
  if (error) return fail(ACTION_MESSAGES.saveFailed);
  if (!data || data.length === 0) return fail(ACTION_MESSAGES.itemMissing);

  refreshLists();
  return ok;
}

export async function deleteItem(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();

  if (!isUuid(id)) return fail(ACTION_MESSAGES.invalidRequest);

  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) return fail(ACTION_MESSAGES.saveFailed);

  refreshLists();
  return ok;
}

/** Deletes every done item in one list. */
export async function clearCompletedItems(listId: string): Promise<ActionResult> {
  const { supabase } = await requireUser();

  if (!isUuid(listId)) return fail(ACTION_MESSAGES.invalidRequest);

  const { error } = await supabase
    .from("items")
    .delete()
    .eq("list_id", listId)
    .eq("completed", true);
  if (error) return fail(ACTION_MESSAGES.saveFailed);

  refreshLists();
  return ok;
}
