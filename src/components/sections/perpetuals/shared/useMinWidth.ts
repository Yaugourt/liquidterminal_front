"use client";

import { useSyncExternalStore } from "react";

/**
 * True from the given window width up. The server and the first client render say `fallback` (the wide
 * layout), then the real width takes over, so a table that drops a column on a narrow screen does not
 * disagree with the HTML the server sent.
 */
export function useMinWidth(px: number, fallback = true): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(`(min-width: ${px}px)`);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(`(min-width: ${px}px)`).matches,
    () => fallback
  );
}
