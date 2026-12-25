"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useDeclareReport } from "./page-chrome";
import { VIEW_PARAM, parseViewMode, type ViewMode } from "./view-mode";

/** Fired after the address bar changed by our own doing, so every reader looks at it again. */
const VIEW_CHANGE_EVENT = "lt:viewmode";

/**
 * Mode the server rendered, for the first client render to agree with it.
 * Absent (a component outside a `ViewModeProvider`) means Screen.
 */
const ServerViewContext = createContext<ViewMode | null>(null);

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(VIEW_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(VIEW_CHANGE_EVENT, onChange);
  };
}

const readUrlMode = (): ViewMode => parseViewMode(new URLSearchParams(window.location.search).get(VIEW_PARAM) ?? undefined);

/**
 * The mode of the page, from the address bar (`?view=report`), so a link to a
 * Report opens in Report and the Back button returns to Screen.
 */
export function useViewMode(): ViewMode {
  const serverMode = useContext(ServerViewContext) ?? "screen";
  return useSyncExternalStore(subscribe, readUrlMode, () => serverMode);
}

/**
 * Switches mode by adding a history entry, without a navigation: the page
 * stays mounted, so no request goes out and the Back button undoes the switch.
 * Next's router wraps `history.pushState`, so the address stays in step with
 * `usePathname` and the router's own state.
 */
export function setViewMode(mode: ViewMode): void {
  if (mode === readUrlMode()) return;
  const url = new URL(window.location.href);
  if (mode === "report") url.searchParams.set(VIEW_PARAM, "report");
  else url.searchParams.delete(VIEW_PARAM);
  window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
}

/** True inside a `ViewModeProvider`: the page has a Report. */
export function useHasReport(): boolean {
  return useContext(ServerViewContext) !== null;
}

/**
 * A page that has a Report wraps itself in this provider. It makes the
 * Screen / Report switch appear in the top bar and the header band, and it
 * lets the first render agree with the server.
 *
 * `initial` is the mode the server read from `searchParams`: the page is a
 * server component that awaits `searchParams` and passes `parseViewMode(view)`.
 * Without it a link straight to a Report would paint Screen first.
 */
export function ViewModeProvider({ initial, children }: { initial: ViewMode; children: ReactNode }) {
  useDeclareReport();
  // A client-side navigation to the same page with another `?view=` re-renders
  // the page with a new `initial` before the address has changed: tell the
  // readers to look at the address again once it has.
  useEffect(() => {
    window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
  }, [initial]);
  return <ServerViewContext.Provider value={initial}>{children}</ServerViewContext.Provider>;
}

/** Children shown in Screen only. They are not mounted in Report, so they fetch nothing there. */
export function ScreenOnly({ children }: { children: ReactNode }) {
  return useViewMode() === "screen" ? <>{children}</> : null;
}

/** Children shown in Report only. They are not mounted in Screen, so they fetch nothing there. */
export function ReportOnly({ children }: { children: ReactNode }) {
  return useViewMode() === "report" ? <>{children}</> : null;
}
