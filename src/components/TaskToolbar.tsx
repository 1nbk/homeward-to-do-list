"use client";

import { useId } from "react";

import { FILTERS } from "@/lib/tasks";
import type { Filter } from "@/lib/types";

import { fieldClass } from "./styles";

const FILTER_LABELS: Record<Filter, string> = {
  all: "All",
  active: "Active",
  completed: "Completed",
};

interface TaskToolbarProps {
  filter: Filter;
  onFilterChange: (filter: Filter) => void;
  query: string;
  onQueryChange: (query: string) => void;
}

/** Status filter and title search. */
export function TaskToolbar({
  filter,
  onFilterChange,
  query,
  onQueryChange,
}: TaskToolbarProps) {
  const searchId = useId();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div
        role="group"
        aria-label="Filter tasks"
        className="flex rounded-lg border border-control bg-surface p-1"
      >
        {FILTERS.map((value) => {
          const selected = value === filter;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={selected}
              onClick={() => onFilterChange(value)}
              className={`h-9 flex-1 rounded-md px-3 text-sm font-medium transition-colors sm:flex-none ${
                selected
                  ? "bg-accent text-accent-fg"
                  : "text-muted hover:bg-surface-muted hover:text-fg"
              }`}
            >
              {FILTER_LABELS[value]}
            </button>
          );
        })}
      </div>

      <div className="sm:flex-1">
        <label htmlFor={searchId} className="sr-only">
          Search tasks
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search tasks"
          autoComplete="off"
          className={fieldClass}
        />
      </div>
    </div>
  );
}
