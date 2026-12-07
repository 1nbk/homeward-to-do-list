import type { Priority } from "@/lib/types";

const STYLES: Record<Priority, string> = {
  low: "bg-low-bg text-low-fg",
  medium: "bg-medium-bg text-medium-fg",
  high: "bg-high-bg text-high-fg",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

/** The priority is always written out, so it never relies on colour alone. */
export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${STYLES[priority]}`}
    >
      <span className="sr-only">Priority: </span>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}
