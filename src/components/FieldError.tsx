import { errorTextClass } from "./styles";

interface FieldErrorProps {
  /** Referenced by the field's `aria-describedby`. */
  id: string;
  message: string | undefined;
}

/**
 * The message under a field.
 *
 * The outer element is a live region that is always in the page, so a screen
 * reader announces the message when it appears. (A region that is inserted
 * together with its text is often not announced.)
 */
export function FieldError({ id, message }: FieldErrorProps) {
  return (
    <div aria-live="polite" aria-atomic="true">
      {message && (
        <p id={id} className={errorTextClass}>
          {message}
        </p>
      )}
    </div>
  );
}
