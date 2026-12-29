"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useHip4MarketCandles, type Hip4MarketRef } from "@/services/hip4";
import { useOnScreen } from "./hooks";

/**
 * The one read of the hourly trades of the chosen outcome, shared by the panels that draw it. It is asked when the first of
 * them is mounted (a closed fold of a phone asks for nothing) and polled while one of them is on screen.
 */
interface SharedCandles {
  read: ReturnType<typeof useHip4MarketCandles>;
  report: (panel: string, onScreen: boolean) => void;
}

const CandlesContext = createContext<SharedCandles | null>(null);

export function CandlesProvider({ market, outcomeId, children }: { market: Hip4MarketRef; outcomeId: number; children: ReactNode }) {
  const [wanted, setWanted] = useState(false);
  const [seen, setSeen] = useState<Readonly<Record<string, boolean>>>({});
  const report = useCallback((panel: string, onScreen: boolean) => {
    setWanted(true);
    setSeen((held) => (held[panel] === onScreen ? held : { ...held, [panel]: onScreen }));
  }, []);
  const read = useHip4MarketCandles(market, outcomeId, Object.values(seen).some(Boolean), wanted);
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
    return () => report(panel, false);
  }, [report, panel, onScreen]);
  return [ref, read] as const;
}
