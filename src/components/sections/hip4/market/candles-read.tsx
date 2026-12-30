"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useHip4MarketCandles, type Hip4MarketRef } from "@/services/hip4";
import { useOnScreen } from "./hooks";

/**
 * The one read of the hourly trades of the chosen outcome, shared by the panels that draw it. It is asked while one of them
 * is mounted and not put away (a closed fold of a phone, or Tables, asks for nothing, even when another outcome is chosen) and
 * polled while one of them is on screen.
 */
interface SharedCandles {
  read: ReturnType<typeof useHip4MarketCandles>;
  /** Where a panel stands: on screen, off screen, or null when it is unmounted or put away. */
  report: (panel: string, onScreen: boolean | null) => void;
}

const CandlesContext = createContext<SharedCandles | null>(null);

export function CandlesProvider({ market, outcomeId, children }: { market: Hip4MarketRef; outcomeId: number; children: ReactNode }) {
  const [seen, setSeen] = useState<Readonly<Record<string, boolean | null>>>({});
  const report = useCallback((panel: string, onScreen: boolean | null) => {
    setSeen((held) => ((held[panel] ?? null) === onScreen ? held : { ...held, [panel]: onScreen }));
  }, []);
  const panels = Object.values(seen);
  const read = useHip4MarketCandles(market, outcomeId, panels.includes(true), panels.some((onScreen) => onScreen !== null));
  return <CandlesContext.Provider value={{ read, report }}>{children}</CandlesContext.Provider>;
}

/** The shared read for one panel, and the ref that goes on its box. `panel` tells the panels apart. */
export function useSharedCandles(panel: string) {
  const shared = useContext(CandlesContext);
  if (!shared) throw new Error("useSharedCandles needs a CandlesProvider");
  const { read, report } = shared;
  const [ref, onScreen] = useOnScreen<HTMLDivElement>();
  useEffect(() => {
    report(panel, onScreen);
    // A panel put away by a change of view stops counting.
    return () => report(panel, null);
  }, [report, panel, onScreen]);
  return [ref, read] as const;
}
