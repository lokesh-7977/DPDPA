import { create } from "zustand";

/**
 * Ephemeral UI state (not persisted, not server data: server data lives in TanStack Query).
 * Components subscribe through the atomic hooks below, so each re-renders only when its own
 * slice changes. Actions live in one stable object that never triggers a re-render.
 */
type UiState = {
  sidebarOpen: boolean;
  actions: {
    toggleSidebar: () => void;
    closeSidebar: () => void;
  };
};

const useUiStore = create<UiState>()((set) => ({
  sidebarOpen: false,
  actions: {
    toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
    closeSidebar: () => set({ sidebarOpen: false }),
  },
}));

export const useSidebarOpen = () => useUiStore((s) => s.sidebarOpen);
export const useUiActions = () => useUiStore((s) => s.actions);
