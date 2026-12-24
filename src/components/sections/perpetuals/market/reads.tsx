"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useReportReadTime } from "@/components/socle/page-chrome";

type Report = (key: string, readAt: number | null) => void;

const ReadsContext = createContext<Report | null>(null);

/**
 * Collects the read time of every part of the page and publishes the NEWEST to the top bar ("updated ..."): each panel
 * dates its own figures in its foot, the header says when anything on the page was last read. Parts report through
 * `useReportedRead`, and take their entry back when they unmount.
 */
export function ReadsProvider({ children }: { children: ReactNode }) {
  const [reads, setReads] = useState<Record<string, number>>({});
  const report = useCallback<Report>((key, readAt) => {
    setReads((current) => {
      if (readAt === null) {
        if (!(key in current)) return current;
        const rest = { ...current };
        delete rest[key];
        return rest;
      }
      return current[key] === readAt ? current : { ...current, [key]: readAt };
    });
  }, []);
  const times = Object.values(reads);
  useReportReadTime(times.length > 0 ? Math.max(...times) : null);
  const value = useMemo(() => report, [report]);
  return <ReadsContext.Provider value={value}>{children}</ReadsContext.Provider>;
}

/** Tells the page when a part's figures were read (its block's `readAt`); `null` while it has none. */
export function useReportedRead(key: string, readAt: number | null): void {
  const report = useContext(ReadsContext);
  useEffect(() => {
    report?.(key, readAt);
    return () => report?.(key, null);
  }, [report, key, readAt]);
}
