"use client";

import { useEffect, useRef } from "react";
import { useViewMode } from "@/components/socle/ViewMode";

/**
 * Switching between Screen and Report lands at the top of the new view: the two have different heights, so
 * the old offset would drop the reader in the middle of a chapter or past the end of the page. The first
 * paint is left alone (a link to a chapter of the Report keeps its anchor).
 */
export function useTopOnViewSwitch() {
  const mode = useViewMode();
  const previous = useRef(mode);
  useEffect(() => {
    if (previous.current === mode) return;
    previous.current = mode;
    window.scrollTo({ top: 0 });
  }, [mode]);
}
