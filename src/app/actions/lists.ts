"use server";

import { revalidatePath } from "next/cache";

import { ACTION_MESSAGES, fail, ok, type ActionResult } from "@/lib/actionResult";
import { requireUser } from "@/lib/auth";
import { HOME_PATH } from "@/lib/routes";
import { isUuid, validateListName } from "@/lib/validation";

/*
 * Every action here follows the same three steps:
 * 1. `requireUser` - no signed-in user, no action.
 * 2. Validate the input again on the server; the browser is never trusted.
 * 3. Run the query with the user's own session, so Row Level Security has
 *    the final say on which rows can be touched.
 */

function refreshLists(): void {
  revalidatePath(HOME_PATH, "layout");
}

export async function createList(input: { id: string; name: string }): Promise<ActionResult> {
  const { supabase, user } = await requireUser();

  if (!isUuid(input?.id) || typeof input.name !== "string") {
    return fail(ACTION_MESSAGES.invalidRequest);
  }
  const name = validateListName(input.name);
  if (!name.ok) return fail(name.error);

  const { error } = await supabase
    .from("lists")
    .insert({ id: input.id, user_id: user.id, name: name.value });
  if (error) return fail(ACTION_MESSAGES.saveFailed);

  refreshLists();
  return ok;
}

export async function renameList(id: string, rawName: string): Promise<ActionResult> {
  const { supabase } = await requireUser();

  if (!isUuid(id) || typeof rawName !== "string") return fail(ACTION_MESSAGES.invalidRequest);
  const name = validateListName(rawName);
  if (!name.ok) return fail(name.error);

  const { data, error } = await supabase
    .from("lists")
    .update({ name: name.value })
    .eq("id", id)
    .select("id");
  if (error) return fail(ACTION_MESSAGES.saveFailed);
  if (!data || data.length === 0) return fail(ACTION_MESSAGES.listMissing);

  refreshLists();
  return ok;
}

/** Deletes a list. The database deletes its items with it (ON DELETE CASCADE). */
export async function deleteList(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();

  if (!isUuid(id)) return fail(ACTION_MESSAGES.invalidRequest);

  const { error } = await supabase.from("lists").delete().eq("id", id);
  if (error) return fail(ACTION_MESSAGES.saveFailed);

  refreshLists();
  return ok;
}
