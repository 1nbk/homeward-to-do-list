import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * `false` on the server and while hydrating, `true` afterwards.
 *
 * Lets a component show a placeholder for browser-only data without a
 * hydration mismatch and without setting state in an effect.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
