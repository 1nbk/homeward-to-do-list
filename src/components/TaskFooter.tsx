"use client";

import { formatRemaining } from "@/lib/tasks";

import { secondaryButtonClass } from "./styles";

interface TaskFooterProps {
  activeCount: number;
  canClearCompleted: boolean;
  onClearCompleted: () => void;
}

export function TaskFooter({
  activeCount,
  canClearCompleted,
  onClearCompleted,
}: TaskFooterProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
      {/* role="status" announces the new count to screen readers when it changes. */}
      <p role="status" className="text-sm text-muted">
        {formatRemaining(activeCount)}
      </p>
      <button
        type="button"
        onClick={onClearCompleted}
        disabled={!canClearCompleted}
        className={secondaryButtonClass}
      >
        Clear completed
      </button>
    </div>
  );
}
