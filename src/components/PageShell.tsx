import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { APP_NAME } from "@/lib/app";

import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";

interface PageShellProps {
  /** Show the signed-in user's email and the log out button. */
  signedIn?: boolean;
  children: ReactNode;
}

/**
 * The frame around every page: the app name, the theme switch and, for
 * signed-in pages, the account menu.
 */
export function PageShell({ signedIn = false, children }: PageShellProps) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-6 sm:py-10">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="rounded text-xl font-bold tracking-tight text-fg">
          {APP_NAME}
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          {signedIn && (
            // The account menu reads the session, so it streams in on its own
            // instead of holding up the rest of the page.
            <Suspense fallback={null}>
              <UserMenu />
            </Suspense>
          )}
          <ThemeToggle />
        </div>
      </header>
      {children}
    </main>
  );
}

/** Shown while a signed-in page's data is loading. */
export function LoadingCard({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface shadow-sm">
      <p role="status" className="px-4 py-10 text-center text-muted">
        {label}
      </p>
    </div>
  );
}
