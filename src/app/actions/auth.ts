"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { AUTH_MESSAGES, describeAuthError, type AuthErrors } from "@/lib/authErrors";
import { HOME_PATH, LOGIN_PATH } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { validateCredentials, type CredentialInput } from "@/lib/validation";

/** What the log in and sign up forms get back when the user is not let in. */
export interface AuthResult {
  errors: AuthErrors;
  /** A neutral message, e.g. "check your inbox". */
  notice?: string;
}

/** Reads the two fields without trusting that the browser sent strings. */
function readCredentials(input: CredentialInput): CredentialInput {
  return {
    email: typeof input?.email === "string" ? input.email : "",
    password: typeof input?.password === "string" ? input.password : "",
  };
}

export async function logIn(input: CredentialInput): Promise<AuthResult> {
  const checked = validateCredentials(readCredentials(input), "login");
  if (!checked.valid) return { errors: checked.errors };

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword(checked.values);
    if (error) return { errors: describeAuthError(error, "login") };
  } catch {
    return { errors: { form: AUTH_MESSAGES.generic } };
  }

  revalidatePath("/", "layout");
  redirect(HOME_PATH);
}

export async function signUp(input: CredentialInput): Promise<AuthResult> {
  const checked = validateCredentials(readCredentials(input), "signup");
  if (!checked.valid) return { errors: checked.errors };

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp(checked.values);
    if (error) return { errors: describeAuthError(error, "signup") };

    // With email confirmation turned on, Supabase hides whether an email is
    // taken: it answers with a user that has no identities.
    if (data.user && data.user.identities?.length === 0) {
      return { errors: { email: AUTH_MESSAGES.emailTaken } };
    }
    // Confirmation is on and the account is new: there is no session yet.
    if (!data.session) return { errors: {}, notice: AUTH_MESSAGES.confirmEmail };
  } catch {
    return { errors: { form: AUTH_MESSAGES.generic } };
  }

  revalidatePath("/", "layout");
  redirect(HOME_PATH);
}

/** Ends the session. Only reachable as a form POST, never as a link. */
export async function logOut(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Even if Supabase can't be reached the user is sent to log in; the
    // proxy decides from there whether a session still exists.
  }

  revalidatePath("/", "layout");
  redirect(LOGIN_PATH);
}
