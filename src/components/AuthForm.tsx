"use client";

import Link from "next/link";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";

import { logIn, signUp } from "@/app/actions/auth";
import { AUTH_MESSAGES, type AuthErrors } from "@/lib/authErrors";
import { LOGIN_PATH, SIGNUP_PATH } from "@/lib/routes";
import { PASSWORD_MIN_LENGTH, validateCredentials, type AuthMode } from "@/lib/validation";

import { FieldError } from "./FieldError";
import { fieldClass, labelClass, primaryButtonClass } from "./styles";

const COPY = {
  login: {
    heading: "Log in",
    intro: "Welcome back. Log in to see your lists.",
    submit: "Log in",
    submitting: "Logging in…",
    switchPrompt: "New here?",
    switchLabel: "Create an account",
    switchHref: SIGNUP_PATH,
  },
  signup: {
    heading: "Create your account",
    intro: "Sign up to start making lists. It only takes an email and a password.",
    submit: "Create account",
    submitting: "Creating account…",
    switchPrompt: "Already have an account?",
    switchLabel: "Log in",
    switchHref: LOGIN_PATH,
  },
} as const;

interface AuthFormProps {
  mode: AuthMode;
}

/**
 * The log in and sign up forms. They share everything but their wording, the
 * action they call and the password rule.
 *
 * Fields are checked in the browser first so mistakes are caught without a
 * round trip; the server checks them again and reports anything only it can
 * know (wrong password, email already registered, too many attempts).
 */
export function AuthForm({ mode }: AuthFormProps) {
  const copy = COPY[mode];
  const id = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<AuthErrors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();

  const ids = {
    email: `${id}-email`,
    emailError: `${id}-email-error`,
    password: `${id}-password`,
    passwordError: `${id}-password-error`,
    passwordHint: `${id}-password-hint`,
  };

  function focusFirstError(found: AuthErrors) {
    if (found.email) emailRef.current?.focus();
    else if (found.password) passwordRef.current?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setNotice(null);

    const checked = validateCredentials({ email, password }, mode);
    if (!checked.valid) {
      setErrors(checked.errors);
      focusFirstError(checked.errors);
      return;
    }

    setErrors({});
    startSubmit(async () => {
      try {
        const action = mode === "login" ? logIn : signUp;
        // On success the action redirects and never returns.
        const result = await action(checked.values);
        if (!result) return;
        setErrors(result.errors);
        setNotice(result.notice ?? null);
        focusFirstError(result.errors);
      } catch {
        setErrors({ form: AUTH_MESSAGES.generic });
      }
    });
  }

  const showHint = mode === "signup";

  return (
    <div className="mx-auto w-full max-w-sm">
      <h1 className="text-3xl font-bold tracking-tight">{copy.heading}</h1>
      <p className="mt-1 text-sm text-muted">{copy.intro}</p>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 space-y-4 rounded-xl border border-border bg-surface p-4 shadow-sm"
      >
        {/* Always in the page, so the message is announced when it appears. */}
        <div role="alert">
          {errors.form && (
            <p className="rounded-lg border border-danger p-3 text-sm font-medium text-danger">
              {errors.form}
            </p>
          )}
        </div>
        <div role="status">
          {notice && (
            <p className="rounded-lg border border-border bg-surface-muted p-3 text-sm text-fg">
              {notice}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={ids.email} className={labelClass}>
            Email
          </label>
          <input
            ref={emailRef}
            id={ids.email}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setErrors((current) => ({ ...current, email: undefined, form: undefined }));
            }}
            aria-required="true"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? ids.emailError : undefined}
            className={fieldClass}
          />
          <FieldError id={ids.emailError} message={errors.email} />
        </div>

        <div>
          <label htmlFor={ids.password} className={labelClass}>
            Password
          </label>
          <input
            ref={passwordRef}
            id={ids.password}
            name="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setErrors((current) => ({ ...current, password: undefined, form: undefined }));
            }}
            aria-required="true"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={
              [errors.password && ids.passwordError, showHint && ids.passwordHint]
                .filter(Boolean)
                .join(" ") || undefined
            }
            className={fieldClass}
          />
          <FieldError id={ids.passwordError} message={errors.password} />
          {showHint && (
            <p id={ids.passwordHint} className="mt-1 text-sm text-muted">
              At least {PASSWORD_MIN_LENGTH} characters.
            </p>
          )}
        </div>

        <button
          type="submit"
          aria-disabled={submitting || undefined}
          className={`${primaryButtonClass} w-full`}
        >
          {submitting ? copy.submitting : copy.submit}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        {copy.switchPrompt}{" "}
        <Link href={copy.switchHref} className="font-medium text-accent hover:underline">
          {copy.switchLabel}
        </Link>
      </p>
    </div>
  );
}
