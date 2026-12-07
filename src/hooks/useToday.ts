import { useSyncExternalStore } from "react";

import { toDateString } from "@/lib/dates";

const CHECK_INTERVAL_MS = 60_000;

function subscribe(listener: () => void): () => void {
  // Re-check every minute so "overdue" turns on by itself after midnight.
  const timer = window.setInterval(listener, CHECK_INTERVAL_MS);
  return () => window.clearInterval(timer);
}

const getSnapshot = () => toDateString(new Date());

const getServerSnapshot = () => null;

/**
 * Today's date as `YYYY-MM-DD` in the user's time zone, or `null` on the
 * server, where the user's time zone is unknown.
 */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
