"use client";

import { useEffect, useId } from "react";
import { create } from "zustand";

/**
 * What a page tells the top bar, which lives above it in the shell: that it
 * has a Report (so the Screen / Report switch shows) and when its data was
 * read (so the bar can say "updated ..."). Pages publish through the hooks
 * below and take their entry back when they unmount, so the bar never keeps a
 * time or a switch from the page before.
 */
interface PageChromeState {
  /** Number of mounted pages that declared a Report (two pages overlap for a moment during a navigation). */
  reports: number;
  /** Read time of each publishing component, in ms since the epoch. */
  reads: Record<string, number>;
  addReport: () => void;
  removeReport: () => void;
  setRead: (id: string, readAt: number | null) => void;
}

const usePageChromeStore = create<PageChromeState>()((set) => ({
  reports: 0,
  reads: {},
  addReport: () => set((s) => ({ reports: s.reports + 1 })),
  removeReport: () => set((s) => ({ reports: Math.max(0, s.reports - 1) })),
  setRead: (id, readAt) =>
    set((s) => {
      const reads = { ...s.reads };
      if (readAt === null) delete reads[id];
      else reads[id] = readAt;
      return { reads };
    }),
}));

/** Declares that the calling page has a Report: shows the Screen / Report switch in the top bar. */
export function useDeclareReport(): void {
  const addReport = usePageChromeStore((s) => s.addReport);
  const removeReport = usePageChromeStore((s) => s.removeReport);
  useEffect(() => {
    addReport();
    return removeReport;
  }, [addReport, removeReport]);
}

/** True when a mounted page has a Report. Always false on the server and during hydration. */
export function useReportAvailable(): boolean {
  return usePageChromeStore((s) => s.reports > 0);
}

/**
 * Publishes the time a page's data was read to the top bar ("updated 09:43:25
 * UTC"). Pass the page's NEWEST read: the bar says when the page last got
 * data, and each panel shows its own read time and says when it is stale, so
 * the bar is never older than a time a panel shows. `null` (nothing read yet)
 * or no call at all shows no time: the bar never invents one. Several
 * components may publish; the bar shows the newest.
 */
export function useReportReadTime(readAt: Date | number | null | undefined): void {
  const id = useId();
  const setRead = usePageChromeStore((s) => s.setRead);
  const ms = readAt == null ? null : new Date(readAt).getTime();
  useEffect(() => {
    setRead(id, ms !== null && Number.isFinite(ms) ? ms : null);
    return () => setRead(id, null);
  }, [id, ms, setRead]);
}

/** The newest read time any component published, or null when none did. */
export function useTopBarReadTime(): number | null {
  return usePageChromeStore((s) => {
    const times = Object.values(s.reads);
    return times.length ? Math.max(...times) : null;
  });
}
