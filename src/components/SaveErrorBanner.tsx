"use client";

import { secondaryButtonClass } from "./styles";

interface SaveErrorBannerProps {
  visible: boolean;
  onRetry: () => void;
}

/**
 * Tells the user when a change could not be written to `localStorage`
 * (storage full, or blocked by the browser's privacy settings). The app keeps
 * working from memory, so the message is honest about what is at risk.
 *
 * The live region is always in the page so the message is announced when it
 * appears.
 */
export function SaveErrorBanner({ visible, onRetry }: SaveErrorBannerProps) {
  return (
    <div aria-live="assertive" aria-atomic="true">
      {visible && (
        <div className="flex flex-col gap-3 rounded-xl border border-danger bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-danger">Your changes couldn&apos;t be saved</p>
            <p className="mt-1 text-sm text-fg">
              This browser&apos;s storage is full or blocked. Your tasks are still here,
              but they will be lost if you close or reload this page.
            </p>
          </div>
          <button type="button" onClick={onRetry} className={`${secondaryButtonClass} shrink-0 whitespace-nowrap`}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
