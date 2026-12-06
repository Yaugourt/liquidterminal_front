"use client";

import { useCallback, useEffect, useState } from "react";
import { useModalStatus } from "@/services/auth/privy";
import { useOnboardingStore } from "@/store/use-onboarding";
import { tutorialSeenKey, useSectionTutorials } from "@/store/use-section-tutorials";
import { useViewMode } from "../ViewMode";
import { tutorialFor } from "./tutorials";

/** Wait after the page shows, so the tutorial does not fight the first paint. */
const FIRST_VISIT_DELAY_MS = 900;
/** How often a tutorial held back by another window looks again. */
const RETRY_MS = 1000;

/**
 * True when the site-wide welcome tour will be (or was) shown in this page
 * load: it had not been seen when the app started. The welcome tour goes
 * first; the section tutorial waits for a later visit. Read once, when this
 * module first runs in the browser, because the welcome tour marks itself seen
 * the moment it opens.
 */
const welcomeTourOwnsThisLoad = typeof window !== "undefined" && !useOnboardingStore.getState().hasSeenWelcome;

/** Another dialog is open: a Radix dialog of the site (the Capture, a login prompt, the welcome tour). */
const anotherDialogIsOpen = (): boolean =>
  document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]') !== null;

/** What a header needs to offer the tutorial of its section. */
export interface SectionTutorialHandle {
  /** The section has a tutorial to show (it is rebuilt and its entry exists): no tutorial, no "?" button. */
  available: boolean;
  /** Opens it, from its first screen. */
  show: () => void;
}

/** The "?" side of a tutorial: whether there is one and how to open it. */
export function useSectionTutorial(id: string): SectionTutorialHandle {
  const open = useSectionTutorials((s) => s.open);
  const show = useCallback(() => open(id), [open, id]);
  return { available: tutorialFor(id) !== null, show };
}

/**
 * The first-visit side: opens the tutorial of `id` by itself, once per
 * browser and version, on any page of the section. It stays out of the way:
 * never in the load that shows the welcome tour, never while another dialog
 * or Privy's window is open (it waits for it to close), never on a Report,
 * never when the address is a Capture link, never in a hidden tab.
 */
export function useAutoOpenTutorial(id: string | null): void {
  const mode = useViewMode();
  const { isOpen: privyOpen } = useModalStatus();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const content = id === null ? null : tutorialFor(id);
    if (id === null || !mounted || !content || welcomeTourOwnsThisLoad || mode === "report" || privyOpen) return;
    // A Capture link opens a dialog of its own: the tutorial is dropped for this page view.
    if (new URLSearchParams(window.location.search).has("capture")) return;

    const key = tutorialSeenKey(id, content.version);
    let timer: ReturnType<typeof setTimeout>;
    const attempt = () => {
      const state = useSectionTutorials.getState();
      if (state.seen[key] || state.openId) return;
      if (document.visibilityState !== "visible" || anotherDialogIsOpen()) {
        timer = setTimeout(attempt, RETRY_MS);
        return;
      }
      state.open(id);
    };
    timer = setTimeout(attempt, FIRST_VISIT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [id, mounted, mode, privyOpen]);
}
