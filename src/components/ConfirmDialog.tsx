"use client";

import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";

import { dangerButtonClass, secondaryButtonClass } from "./styles";

interface ConfirmDialogProps {
  title: string;
  message: ReactNode;
  /** Label of the button that goes ahead. */
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const FOCUSABLE = "button:not([disabled]), [href], input, select, textarea, [tabindex]";

/**
 * A modal confirmation for actions that can't be undone.
 *
 * The dialog is open for as long as it is rendered: the parent mounts it to
 * ask the question and unmounts it once `onConfirm` or `onCancel` has fired.
 *
 * Keyboard and screen-reader behaviour:
 * - `role="alertdialog"`, named by its title and described by its message.
 * - Focus starts on Cancel, so a stray Enter never confirms.
 * - Tab and Shift+Tab cycle inside the dialog.
 * - Escape, or a click on the backdrop, cancels.
 * - On close, focus goes back to the control that opened the dialog, if that
 *   control is still there and usable.
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    cancelRef.current?.focus();

    // Stop the page behind from scrolling while the dialog is open.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      // The opener may be gone (its task was deleted) or disabled (nothing
      // left to clear). In that case the parent decides where focus goes.
      if (
        opener instanceof HTMLElement &&
        opener.isConnected &&
        !opener.matches(":disabled")
      ) {
        opener.focus();
      }
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== "Tab") return;

    // Keep focus inside: wrap from the last control to the first and back.
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || !dialog.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleBackdropMouseDown(event: MouseEvent<HTMLDivElement>) {
    // Only a press that starts on the backdrop itself counts as "outside".
    if (event.target !== event.currentTarget) return;
    // Without this the browser finishes the press by moving focus to <body>,
    // undoing the return of focus to the control that opened the dialog.
    event.preventDefault();
    onCancel();
  }

  return (
    <div
      data-testid="dialog-backdrop"
      onMouseDown={handleBackdropMouseDown}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-message`}
        onKeyDown={handleKeyDown}
        className="w-full max-w-md rounded-xl border border-border bg-surface p-5 shadow-xl"
      >
        <h2 id={`${id}-title`} className="text-lg font-semibold text-fg">
          {title}
        </h2>
        <p id={`${id}-message`} className="mt-2 text-sm break-words text-muted">
          {message}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className={secondaryButtonClass}
          >
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} className={dangerButtonClass}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
