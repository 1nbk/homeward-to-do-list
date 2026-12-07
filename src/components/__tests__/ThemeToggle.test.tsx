import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ThemeToggle } from "@/components/ThemeToggle";
import { syncThemeFromStorage, THEME_STORAGE_KEY } from "@/lib/theme";

function htmlTheme(): string | null {
  return document.documentElement.getAttribute("data-theme");
}

describe("ThemeToggle", () => {
  it("offers dark mode when the page is light", () => {
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();
    expect(htmlTheme()).toBe("light");
  });

  it("switches to dark, saves the choice and updates its label", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));

    expect(htmlTheme()).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });

  it("switches back to light", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button"));
    await user.click(screen.getByRole("button"));

    expect(htmlTheme()).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("starts from the saved theme", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    syncThemeFromStorage();

    render(<ThemeToggle />);

    expect(htmlTheme()).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });

  it("works from the keyboard", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.tab();
    await user.keyboard("{Enter}");

    expect(htmlTheme()).toBe("dark");
  });
});
