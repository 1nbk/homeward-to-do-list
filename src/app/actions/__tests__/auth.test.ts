import { beforeEach, describe, expect, it, vi } from "vitest";

import { logIn, logOut, signUp } from "@/app/actions/auth";
import { AUTH_MESSAGES } from "@/lib/authErrors";
import { CREDENTIAL_MESSAGES } from "@/lib/validation";
import { createFakeSupabase, type FakeSupabase } from "@/test/fakeSupabase";

// No real Supabase: the actions get a fake client.
let fake: FakeSupabase;

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => fake.client),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

const VALID = { email: "person@example.com", password: "correct horse" };

beforeEach(() => {
  fake = createFakeSupabase(null);
});

describe("logIn", () => {
  it("signs in and goes to the lists", async () => {
    await expect(logIn({ ...VALID, email: "  person@example.com " })).rejects.toThrow(
      "REDIRECT /lists",
    );
    expect(fake.auth.signInWithPassword).toHaveBeenCalledExactlyOnceWith(VALID);
  });

  it("reports empty fields without calling Supabase", async () => {
    expect(await logIn({ email: " ", password: "" })).toEqual({
      errors: {
        email: CREDENTIAL_MESSAGES.emailRequired,
        password: CREDENTIAL_MESSAGES.passwordRequired,
      },
    });
    expect(fake.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("treats fields that are not text as empty", async () => {
    const result = await logIn({ email: null, password: ["x"] } as never);

    expect(result.errors.email).toBe(CREDENTIAL_MESSAGES.emailRequired);
    expect(result.errors.password).toBe(CREDENTIAL_MESSAGES.passwordRequired);
  });

  it("does not enforce the new-password length on an existing password", async () => {
    await expect(logIn({ ...VALID, password: "short" })).rejects.toThrow("REDIRECT /lists");
  });

  it("gives one message for wrong credentials, whichever part was wrong", async () => {
    fake.auth.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "invalid_credentials", message: "Invalid login credentials", status: 400 },
    });

    expect(await logIn(VALID)).toEqual({ errors: { form: AUTH_MESSAGES.wrongCredentials } });
  });

  it("explains a rate limit", async () => {
    fake.auth.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "over_request_rate_limit", status: 429 },
    });

    expect(await logIn(VALID)).toEqual({ errors: { form: AUTH_MESSAGES.rateLimited } });
  });

  it("gives a friendly message when Supabase can't be reached", async () => {
    fake.auth.signInWithPassword.mockRejectedValue(new Error("fetch failed"));

    expect(await logIn(VALID)).toEqual({ errors: { form: AUTH_MESSAGES.generic } });
  });
});

describe("signUp", () => {
  it("creates the account and goes to the lists", async () => {
    await expect(signUp(VALID)).rejects.toThrow("REDIRECT /lists");
    expect(fake.auth.signUp).toHaveBeenCalledExactlyOnceWith(VALID);
  });

  it("reports empty fields without calling Supabase", async () => {
    expect(await signUp({ email: "", password: "" })).toEqual({
      errors: {
        email: CREDENTIAL_MESSAGES.emailRequired,
        password: CREDENTIAL_MESSAGES.passwordRequired,
      },
    });
    expect(fake.auth.signUp).not.toHaveBeenCalled();
  });

  it("refuses a password under 8 characters even if the browser check was skipped", async () => {
    expect(await signUp({ ...VALID, password: "1234567" })).toEqual({
      errors: { password: CREDENTIAL_MESSAGES.passwordTooShort },
    });
    expect(fake.auth.signUp).not.toHaveBeenCalled();
  });

  it("says the email is already registered", async () => {
    fake.auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: "user_already_exists", message: "User already registered", status: 422 },
    });

    expect(await signUp(VALID)).toEqual({ errors: { email: AUTH_MESSAGES.emailTaken } });
  });

  it("also spots a registered email when Supabase hides it behind email confirmation", async () => {
    fake.auth.signUp.mockResolvedValue({
      data: { user: { identities: [] }, session: null },
      error: null,
    });

    expect(await signUp(VALID)).toEqual({ errors: { email: AUTH_MESSAGES.emailTaken } });
  });

  it("explains a password Supabase considers too weak", async () => {
    fake.auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: "weak_password", status: 422 },
    });

    expect(await signUp(VALID)).toEqual({ errors: { password: AUTH_MESSAGES.weakPassword } });
  });

  it("explains a rate limit", async () => {
    fake.auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: "over_email_send_rate_limit", status: 429 },
    });

    expect(await signUp(VALID)).toEqual({ errors: { form: AUTH_MESSAGES.rateLimited } });
  });

  it("asks the user to confirm their email when the project requires it", async () => {
    fake.auth.signUp.mockResolvedValue({
      data: { user: { identities: [{}] }, session: null },
      error: null,
    });

    expect(await signUp(VALID)).toEqual({ errors: {}, notice: AUTH_MESSAGES.confirmEmail });
  });
});

describe("logOut", () => {
  it("ends the session and goes to log in", async () => {
    await expect(logOut()).rejects.toThrow("REDIRECT /login");
    expect(fake.auth.signOut).toHaveBeenCalledOnce();
  });

  it("still goes to log in when Supabase can't be reached", async () => {
    fake.auth.signOut.mockRejectedValue(new Error("fetch failed"));

    await expect(logOut()).rejects.toThrow("REDIRECT /login");
  });
});
