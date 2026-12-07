/**
 * Class strings shared by several components.
 * Controls are 44px tall so they are comfortable touch targets.
 */

export const fieldClass =
  "h-11 w-full rounded-lg border border-control bg-surface px-3 text-base text-fg placeholder:text-muted";

export const labelClass = "mb-1 block text-sm font-medium text-fg";

export const primaryButtonClass =
  "inline-flex h-11 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover";

export const secondaryButtonClass =
  "inline-flex h-11 items-center justify-center rounded-lg border border-control bg-surface px-4 text-sm font-medium text-fg transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-surface";

/** For actions that destroy data, such as the Delete button in a confirmation. */
export const dangerButtonClass =
  "inline-flex h-11 items-center justify-center rounded-lg bg-danger px-4 text-sm font-semibold text-danger-fg transition-opacity hover:opacity-90";

export const iconButtonClass =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-fg";

export const errorTextClass = "mt-1 text-sm font-medium text-danger";
