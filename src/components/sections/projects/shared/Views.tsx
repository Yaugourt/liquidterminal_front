"use client";

import { useEffect, type ReactNode } from "react";
import { PanelViewProvider } from "@/components/socle/PanelView";
import type { PanelView } from "@/components/socle/panel-view";
import { VIEW_CHANGE_EVENT } from "@/components/socle/view-address";

/**
 * The three views on a page that has no Report: `ViewModeProvider` would also bring the Screen / Report switch. `show` is
 * null where a view would be empty: the page then draws no control and keeps one view, whatever its address says.
 */
export function Views({ show, children }: { show: PanelView | null; children: ReactNode }) {
  // A navigation to the same page with another `?show=` renders before the address has changed: look at it again once it has.
  useEffect(() => {
    window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
  }, [show]);
  return <PanelViewProvider value={show}>{children}</PanelViewProvider>;
}
