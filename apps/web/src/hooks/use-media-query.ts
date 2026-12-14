import { useCallback, useSyncExternalStore } from "react";

// One MediaQueryList per query string, shared by every component that asks.
const lists = new Map<string, MediaQueryList>();
const listFor = (query: string): MediaQueryList => {
  let list = lists.get(query);
  if (!list) {
    list = window.matchMedia(query);
    lists.set(query, list);
  }
  return list;
};

/**
 * Whether a CSS media query matches, subscribed with useSyncExternalStore (no effect, no
 * tearing). `serverValue` is used during SSR and hydration; pick the mobile-first answer.
 */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = listFor(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => listFor(query).matches,
    () => serverValue,
  );
}
