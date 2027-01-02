"use client";

import { Activity, useEffect, useRef, type ReactNode } from "react";

/**
 * Content a view can put away: mounted the first time it is shown, then hidden rather than unmounted, so a sort, a
 * search or a period is still there when it comes back. While it is hidden its effects are stopped (React `Activity`):
 * no poll, no socket, no timer. `useDataFetching` keeps its answer and asks again only when that answer is too old.
 */
export function KeptMounted({ shown, children }: { shown: boolean; children: ReactNode }) {
  const wasShown = useRef(false);
  useEffect(() => {
    if (shown) wasShown.current = true;
  }, [shown]);
  if (!shown && !wasShown.current) return null;
  return <Activity mode={shown ? "visible" : "hidden"}>{children}</Activity>;
}
