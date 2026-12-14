import { useCallback, useRef } from "react";

/**
 * Debounces work triggered by events, without effects. Pass the work at call time, so it always
 * sees the latest props / state:
 *
 *   const debounce = useDebouncedCallback(300);
 *   <input onChange={(e) => { const v = e.target.value; debounce(() => setSearch(v)); }} />
 *
 * To keep an input responsive while a heavy list re-renders, prefer React's useDeferredValue.
 */
export function useDebouncedCallback(delayMs: number): (work: () => void) => void {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  return useCallback(
    (work: () => void) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(work, delayMs);
    },
    [delayMs],
  );
}
