/**
 * Turns an error from Supabase Auth into a message a person can act on.
 *
 * Pure, so every case can be unit tested. Supabase reports a stable `code` on
 * current servers; the wording of `message` is checked as a fallback.
 */

import type { AuthMode, CredentialErrors } from "./validation";

export const AUTH_MESSAGES = {
  wrongCredentials: "Email or password is incorrect.",
  emailTaken: "An account with this email already exists. Log in instead.",
  weakPassword:
    "That password is too easy to guess. Use at least 8 characters and avoid common words.",
  rateLimited: "Too many attempts. Wait a minute, then try again.",
  emailNotConfirmed: "Confirm your email address first, using the link we sent you.",
  emailInvalid: "Enter a valid email address, like name@example.com.",
  signupDisabled: "Creating new accounts is turned off for this app.",
  confirmEmail: "Check your inbox to confirm your email address, then log in.",
  generic: "Something went wrong. Please try again.",
} as const;

/** Errors for the form: one per field, plus one for the form as a whole. */
export interface AuthErrors extends CredentialErrors {
  form?: string;
}

/** The parts of a Supabase `AuthError` this file looks at. */
export interface AuthErrorLike {
  code?: string;
  status?: number;
  message?: string;
}

export function describeAuthError(error: AuthErrorLike, mode: AuthMode): AuthErrors {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();

  if (
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    error.status === 429 ||
    message.includes("rate limit")
  ) {
    return { form: AUTH_MESSAGES.rateLimited };
  }
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    message.includes("already registered")
  ) {
    return { email: AUTH_MESSAGES.emailTaken };
  }
  if (code === "weak_password" || (mode === "signup" && message.includes("password should"))) {
    return { password: AUTH_MESSAGES.weakPassword };
  }
  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return { form: AUTH_MESSAGES.wrongCredentials };
  }
  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return { form: AUTH_MESSAGES.emailNotConfirmed };
  }
  if (code === "email_address_invalid") return { email: AUTH_MESSAGES.emailInvalid };
  if (code === "signup_disabled") return { form: AUTH_MESSAGES.signupDisabled };

  return { form: AUTH_MESSAGES.generic };
}
