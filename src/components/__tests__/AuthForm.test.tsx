import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { logIn, signUp } from "@/app/actions/auth";
import { AuthForm } from "@/components/AuthForm";
import { AUTH_MESSAGES } from "@/lib/authErrors";
import { CREDENTIAL_MESSAGES } from "@/lib/validation";

// The Server Actions are replaced, so no test needs Supabase or a network.
vi.mock("@/app/actions/auth", () => ({
  logIn: vi.fn(),
  signUp: vi.fn(),
  logOut: vi.fn(),
}));

beforeEach(() => {
  // A successful action redirects and never hands anything back.
  vi.mocked(logIn).mockReset().mockResolvedValue(undefined as never);
  vi.mocked(signUp).mockReset().mockResolvedValue(undefined as never);
});

const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("Password");

async function submit(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("button", { name }));
  await act(async () => {});
}

describe("AuthForm (log in)", () => {
  it("labels its fields and links to sign up", () => {
    render(<AuthForm mode="login" />);

    expect(screen.getByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
    expect(email()).toHaveAttribute("type", "email");
    expect(password()).toHaveAttribute("type", "password");
    expect(password()).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/signup",
    );
  });

  it("shows an error under each empty field and does not call the server", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    await submit(user, "Log in");

    expect(email()).toBeInvalid();
    expect(email()).toHaveAccessibleDescription(CREDENTIAL_MESSAGES.emailRequired);
    expect(password()).toHaveAccessibleDescription(CREDENTIAL_MESSAGES.passwordRequired);
    expect(email()).toHaveFocus();
    expect(logIn).not.toHaveBeenCalled();
  });

  it("refuses something that is not an email address", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    await user.type(email(), "not-an-email");
    await user.type(password(), "secret");
    await submit(user, "Log in");

    expect(email()).toHaveAccessibleDescription(CREDENTIAL_MESSAGES.emailInvalid);
    expect(logIn).not.toHaveBeenCalled();
  });

  it("clears a field's error as soon as the field is edited", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);
    await submit(user, "Log in");

    await user.type(email(), "a");

    expect(email()).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText(CREDENTIAL_MESSAGES.emailRequired)).not.toBeInTheDocument();
    expect(password()).toBeInvalid();
  });

  it("sends the trimmed email and the password to the server", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    await user.type(email(), "  person@example.com ");
    await user.type(password(), "short{Enter}");
    await act(async () => {});

    expect(logIn).toHaveBeenCalledExactlyOnceWith({
      email: "person@example.com",
      password: "short",
    });
    expect(screen.queryByRole("alert")).toBeEmptyDOMElement();
  });

  it("shows the server's message for wrong credentials", async () => {
    vi.mocked(logIn).mockResolvedValue({ errors: { form: AUTH_MESSAGES.wrongCredentials } });
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    await user.type(email(), "person@example.com");
    await user.type(password(), "wrong-password");
    await submit(user, "Log in");

    expect(screen.getByRole("alert")).toHaveTextContent(AUTH_MESSAGES.wrongCredentials);
    // What was typed is kept so it can be corrected.
    expect(email()).toHaveValue("person@example.com");
  });

  it("shows a friendly message when the server can't be reached", async () => {
    vi.mocked(logIn).mockRejectedValue(new Error("network"));
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    await user.type(email(), "person@example.com");
    await user.type(password(), "a-password");
    await submit(user, "Log in");

    expect(screen.getByRole("alert")).toHaveTextContent(AUTH_MESSAGES.generic);
  });
});

describe("AuthForm (sign up)", () => {
  it("explains the password rule up front and links to log in", () => {
    render(<AuthForm mode="signup" />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Create your account" }),
    ).toBeInTheDocument();
    expect(password()).toHaveAccessibleDescription("At least 8 characters.");
    expect(password()).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  });

  it("refuses a password shorter than 8 characters", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="signup" />);

    await user.type(email(), "person@example.com");
    await user.type(password(), "1234567");
    await submit(user, "Create account");

    expect(password()).toBeInvalid();
    expect(password()).toHaveAccessibleDescription(
      new RegExp(CREDENTIAL_MESSAGES.passwordTooShort),
    );
    expect(password()).toHaveFocus();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("creates the account when both fields are valid", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="signup" />);

    await user.type(email(), "person@example.com");
    await user.type(password(), "12345678");
    await submit(user, "Create account");

    expect(signUp).toHaveBeenCalledExactlyOnceWith({
      email: "person@example.com",
      password: "12345678",
    });
  });

  it("shows under the email field that the address is already registered", async () => {
    vi.mocked(signUp).mockResolvedValue({ errors: { email: AUTH_MESSAGES.emailTaken } });
    const user = userEvent.setup();
    render(<AuthForm mode="signup" />);

    await user.type(email(), "taken@example.com");
    await user.type(password(), "12345678");
    await submit(user, "Create account");

    expect(email()).toBeInvalid();
    expect(email()).toHaveAccessibleDescription(AUTH_MESSAGES.emailTaken);
    expect(email()).toHaveFocus();
  });

  it("shows the server's weak-password and rate-limit messages", async () => {
    vi.mocked(signUp).mockResolvedValue({
      errors: { password: AUTH_MESSAGES.weakPassword, form: AUTH_MESSAGES.rateLimited },
    });
    const user = userEvent.setup();
    render(<AuthForm mode="signup" />);

    await user.type(email(), "person@example.com");
    await user.type(password(), "password");
    await submit(user, "Create account");

    expect(password()).toHaveAccessibleDescription(new RegExp(AUTH_MESSAGES.weakPassword));
    expect(screen.getByRole("alert")).toHaveTextContent(AUTH_MESSAGES.rateLimited);
  });

  it("tells the user to check their inbox when confirmation is required", async () => {
    vi.mocked(signUp).mockResolvedValue({ errors: {}, notice: AUTH_MESSAGES.confirmEmail });
    const user = userEvent.setup();
    render(<AuthForm mode="signup" />);

    await user.type(email(), "person@example.com");
    await user.type(password(), "12345678");
    await submit(user, "Create account");

    expect(screen.getByText(AUTH_MESSAGES.confirmEmail)).toBeInTheDocument();
  });
});
