"use client";

import { catchError, type ErrorInfo } from "next/error";
import { Suspense, useContext, useEffect, type ReactNode } from "react";
import { LoadingLimitContext } from "@/hooks/loadingLimit";
import { useDeclareReport } from "./page-chrome";
import { LOADING_LIMIT_MS } from "./panel-state";
import type { PanelView } from "./panel-view";
import { PanelStack } from "./PanelRow";
import { PanelFailure } from "./PanelStates";
import { PanelViewProvider } from "./PanelView";
import { readUrlMode, ServerViewContext, useViewMode } from "./useViewMode";
import { VIEW_CHANGE_EVENT, writeAddress } from "./view-address";
import { VIEW_PARAM, type ViewMode } from "./view-mode";

export { useViewMode };

/** Switches mode without a navigation (see `writeAddress`): no request goes out and the Back button undoes the switch. */
export function setViewMode(mode: ViewMode): void {
  if (mode !== readUrlMode()) writeAddress(VIEW_PARAM, mode === "report" ? "report" : null);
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
 *
 * `show` gives the page its three views (all panels, charts, tables): it is
 * `parsePanelView(show)`, read by the same server component. The page then
 * draws its panels with `PanelBoard`. Without it the page keeps one view.
 *
 * It also gives the reads of the page their limit (`LOADING_LIMIT_MS`): a read made above it has none.
 */
export function ViewModeProvider({ initial, show, children }: { initial: ViewMode; show?: PanelView; children: ReactNode }) {
  useDeclareReport();
  // A client-side navigation to the same page with another `?view=` or `?show=` re-renders
  // the page with a new value before the address has changed: tell the
  // readers to look at the address again once it has.
  useEffect(() => {
    window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
  }, [initial, show]);
  return (
    <ServerViewContext.Provider value={initial}>
      <PanelViewProvider value={show ?? null}>
        <LoadingLimitContext.Provider value={LOADING_LIMIT_MS}>{children}</LoadingLimitContext.Provider>
      </PanelViewProvider>
    </ServerViewContext.Provider>
  );
}

/** Children shown in Screen only. They are not mounted in Report, so they fetch nothing there. */
export function ScreenOnly({ children }: { children: ReactNode }) {
  return useViewMode() === "screen" ? <>{children}</> : null;
}

/** What stands in the place of a Report that threw while rendering. React has already logged the error. */
function ReportFailure(_props: object, { reset }: ErrorInfo) {
  return (
    <PanelStack>
      <div className="flex min-h-[240px] flex-col rounded-panel bg-surface p-4">
        <PanelFailure title="This Report could not be shown" retryLabel="Try again" onRetry={reset}>
          <button
            type="button"
            onClick={() => setViewMode("screen")}
            className="focus-ring inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-text-secondary underline underline-offset-4 hover:text-text-primary max-[760px]:h-11"
          >
            Back to Screen
          </button>
        </PanelFailure>
      </div>
    </PanelStack>
  );
}

const ReportGuard = catchError(ReportFailure);

/**
 * Children shown in Report only. They are not mounted in Screen, so they fetch nothing there.
 *
 * A Report that throws while rendering is replaced by a short message: the rest
 * of the page stays. Leaving Report unmounts the guard, so coming back tries
 * again. An error boundary does nothing on the server, hence the `Suspense`:
 * a throw there stays inside it, and the browser renders that part again, under
 * the guard.
 */
export function ReportOnly({ children }: { children: ReactNode }) {
  return useViewMode() === "report" ? (
    <ReportGuard>
      <Suspense>{children}</Suspense>
    </ReportGuard>
  ) : null;
}
