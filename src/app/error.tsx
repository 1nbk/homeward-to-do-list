"use client";

import { primaryButtonClass } from "@/components/styles";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Shown when a page fails to load, for example when the database can't be reached. */
export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <div
        role="alert"
        className="rounded-xl border border-border bg-surface p-6 text-center shadow-sm"
      >
        <h1 className="text-2xl font-bold tracking-tight">Something went wrong</h1>
        <p className="mt-2 text-muted">
          We couldn&apos;t load this page. Check your connection and try again.
        </p>
        <button type="button" onClick={reset} className={`${primaryButtonClass} mt-5`}>
          Try again
        </button>
      </div>
    </main>
  );
}