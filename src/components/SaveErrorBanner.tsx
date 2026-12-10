"use client";

import { secondaryButtonClass } from "./styles";

interface SaveErrorBannerProps {
  /** Why the change could not be saved, or `null` when there is nothing to report. */
  message: string | null;
  onRetry: () => void;
  onDismiss: () => void;
}

/**
 * Tells the user when a change could not be saved on the server. The change
 * has already been undone on screen, so what they see is what is saved.
 *
 * The live region is always in the page so the message is announced when it
 * appears.
 */
export function SaveErrorBanner({ message, onRetry, onDismiss }: SaveErrorBannerProps) {
  return (
    <div aria-live="assertive" aria-atomic="true">
      {message !== null && (
        <div className="flex flex-col gap-3 rounded-xl border border-danger bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-danger">Your change wasn&apos;t saved</p>
            <p className="mt-1 text-sm text-fg">{message}</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={onDismiss} className={secondaryButtonClass}>
              Dismiss
            </button>
            <button
              type="button"
              onClick={onRetry}
              className={`${secondaryButtonClass} whitespace-nowrap`}
            >
              Try again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
