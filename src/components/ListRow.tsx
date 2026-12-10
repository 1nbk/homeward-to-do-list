"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import type { List } from "@/lib/types";
import { validateListName } from "@/lib/validation";

import { FieldError } from "./FieldError";
import { PencilIcon, TrashIcon } from "./icons";
import {
  fieldClass,
  iconButtonClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./styles";

interface ListRowProps {
  list: List;
  /** Where the list's items are shown. */
  href: string;
  /** For example "3 open". */
  openCountLabel: string;
  onRename: (id: string, name: string) => void;
  onDelete: (list: List) => void;
}

/** One list: a link to its items, its open count, and rename and delete. */
export function ListRow({ list, href, openCountLabel, onRename, onDelete }: ListRowProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const renameButtonRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(list.name);
  const [attempted, setAttempted] = useState(false);

  // Move the keyboard into the field when renaming starts, and back to the
  // rename button when it ends.
  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else if (wasEditing.current) {
      renameButtonRef.current?.focus();
    }
    wasEditing.current = editing;
  }, [editing]);

  function startEditing() {
    setName(list.name);
    setAttempted(false);
    setEditing(true);
  }

  if (editing) {
    const checked = validateListName(name);
    const error = attempted && !checked.ok ? checked.error : undefined;
    const errorId = `${id}-error`;

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!checked.ok) {
        setAttempted(true);
        inputRef.current?.focus();
        return;
      }
      if (checked.value !== list.name) onRename(list.id, checked.value);
      setEditing(false);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setEditing(false);
      }
    };

    return (
      <li className="p-4">
        <form
          onSubmit={handleSubmit}
          onKeyDown={handleKeyDown}
          noValidate
          aria-label={`Rename list: ${list.name}`}
          className="space-y-3"
        >
          <div>
            <label htmlFor={`${id}-name`} className={labelClass}>
              List name
            </label>
            <input
              ref={inputRef}
              id={`${id}-name`}
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="off"
              aria-required="true"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className={fieldClass}
            />
            <FieldError id={errorId} message={error} />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className={secondaryButtonClass}
            >
              Cancel
            </button>
            <button type="submit" className={primaryButtonClass}>
              Save
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-1 py-1 pr-2 pl-4">
      <Link
        href={href}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded py-2 font-medium text-fg hover:text-accent"
      >
        <span className="min-w-0 break-words">{list.name}</span>
      </Link>
      <span className="shrink-0 rounded-full bg-surface-muted px-2.5 py-0.5 text-sm text-muted tabular-nums">
        {openCountLabel}
      </span>
      <div className="flex shrink-0">
        <button
          ref={renameButtonRef}
          type="button"
          onClick={startEditing}
          aria-label={`Rename list: ${list.name}`}
          title="Rename"
          className={iconButtonClass}
        >
          <PencilIcon />
        </button>
        <button
          type="button"
          onClick={() => onDelete(list)}
          aria-label={`Delete list: ${list.name}`}
          title="Delete"
          className={`${iconButtonClass} hover:text-danger`}
        >
          <TrashIcon />
        </button>
      </div>
    </li>
  );
}
