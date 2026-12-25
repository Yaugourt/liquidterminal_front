import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

/**
 * Menu preference: the desktop rail (64 px, icons only) or the full 240 px
 * menu. The list of lines is fixed (see `sidebar-config`), so this is the only
 * thing a visitor can change and the only thing stored.
 */
interface SidebarUiState {
  /** Desktop only: true renders the 64 px icon rail, false the full 240 px menu. */
  collapsed: boolean;
  toggleCollapsed: () => void;
}

/**
 * Bump alongside a breaking change to the persisted shape, then extend `migrate`.
 * v5: the menu is a fixed list of sections; the fold state, the layout mode
 * and the per-line preferences of v4 are gone. Only `collapsed` is carried over.
 */
const SIDEBAR_UI_VERSION = 5;

/** Key of the removed "Customize sidebar" preferences (hidden and reordered lines). */
const LEGACY_PREFERENCES_KEY = "sidebar-preferences-storage";

export const useSidebarUi = create<SidebarUiState>()(
  persist(
    (set) => ({
      collapsed: false,
      toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
    }),
    {
      name: "sidebar-ui",
      storage: createJSONStorage(() => localStorage),
      version: SIDEBAR_UI_VERSION,
      /**
       * Without a migrate, zustand discards a mismatched blob AND logs
       * "State loaded from storage couldn't be migrated". Every older version
       * carried `collapsed`, so that one field is read back and the rest is
       * dropped: a browser that hid lines in v4 sees every section again.
       */
      migrate: (persisted): Pick<SidebarUiState, "collapsed"> => {
        const collapsed = (persisted as Partial<SidebarUiState> | null)?.collapsed;
        return { collapsed: typeof collapsed === "boolean" ? collapsed : false };
      },
      // The customize preferences have no reader any more: do not leave them behind.
      onRehydrateStorage: () => () => {
        try {
          localStorage.removeItem(LEGACY_PREFERENCES_KEY);
        } catch {
          // Storage can be blocked (private mode): nothing to clean then.
        }
      },
    }
  )
);
