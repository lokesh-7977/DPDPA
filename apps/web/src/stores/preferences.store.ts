import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type TableDensity = "comfortable" | "compact";

type PreferencesState = {
  tableDensity: TableDensity;
  actions: {
    setTableDensity: (density: TableDensity) => void;
  };
};

/**
 * Per-browser preferences in localStorage. `skipHydration`: the server renders the defaults and
 * the stored values are applied once, right after the first client render
 * (src/router.tsx → rehydratePreferences), so SSR markup and hydration always match.
 */
const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      tableDensity: "comfortable",
      actions: {
        setTableDensity: (tableDensity) => set({ tableDensity }),
      },
    }),
    {
      name: "dpdpa-preferences",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ tableDensity: s.tableDensity }),
    },
  ),
);

export const useTableDensity = () => usePreferencesStore((s) => s.tableDensity);
export const usePreferencesActions = () => usePreferencesStore((s) => s.actions);

/** Applies stored preferences (browser only; storage can be blocked, which leaves defaults). */
export function rehydratePreferences(): void {
  try {
    void usePreferencesStore.persist.rehydrate();
  } catch {
    // Private mode / blocked storage: keep defaults.
  }
}
