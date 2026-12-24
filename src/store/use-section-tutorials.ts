import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Section tutorials: which ones this browser has seen, and which one is open.
 *
 * The flag is kept per section AND per version (`perpetuals@1`): a tutorial
 * rewritten with a higher `version` shows again to everyone, once. Persistence
 * is the browser only (no account, no request). Same pattern as
 * `use-onboarding`: the persisted part is only trustworthy after mount, so a
 * component reading `seen` gates on a mounted flag.
 */
interface SectionTutorialsState {
  /** `${id}@${version}` of every tutorial shown to this browser. */
  seen: Record<string, true>;
  /** The tutorial that is open right now (not persisted): a section id, or `demo` for /socle. */
  openId: string | null;

  open: (id: string) => void;
  close: () => void;
  /** Records that this version of the tutorial has been shown. */
  markSeen: (id: string, version: number) => void;
  /** Forgets every version of one tutorial: the next first-visit check opens it again (the demo's reset). */
  clearSeen: (id: string) => void;
}

/** The storage key of one version of one tutorial. */
export const tutorialSeenKey = (id: string, version: number): string => `${id}@${version}`;

export const useSectionTutorials = create<SectionTutorialsState>()(
  persist(
    (set) => ({
      seen: {},
      openId: null,

      open: (id) => set({ openId: id }),
      close: () => set({ openId: null }),
      markSeen: (id, version) => set((state) => ({ seen: { ...state.seen, [tutorialSeenKey(id, version)]: true } })),
      clearSeen: (id) =>
        set((state) => ({ seen: Object.fromEntries(Object.entries(state.seen).filter(([key]) => !key.startsWith(`${id}@`))) as Record<string, true> })),
    }),
    {
      name: "section-tutorials-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ seen: state.seen }),
      version: 1,
    }
  )
);
