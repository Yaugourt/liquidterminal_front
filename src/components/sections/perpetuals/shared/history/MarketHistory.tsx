"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { ChartLine } from "lucide-react";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { PanelToolButton } from "@/components/socle/PanelToolButton";
import { SocleDialog } from "@/components/socle/SocleDialog";
import { marketText } from "../labels";

interface MarketHistoryApi {
  /** Opens the history of one market; `opener` gets the focus back when the window closes. */
  open: (market: string, opener: HTMLElement | null) => void;
  /** What the history button of a market is called. */
  buttonLabel: (market: string) => string;
}

const MarketHistoryContext = createContext<MarketHistoryApi | null>(null);

interface MarketHistoryProviderProps {
  /** The accessible name of a market's history button: "Funding history of BTC". */
  buttonLabel: (market: string) => string;
  /** What the window is about, for a screen reader: "The hourly funding rate of BTC over 7 to 90 days, annualized." */
  description: (market: string) => string;
  /** The panel of one market, mounted only while the window is open (it owns the read of that market). */
  panel: (market: string) => ReactNode;
  children: ReactNode;
}

/**
 * The one window of a tab that shows a market's hourly history (funding, open interest). Any panel that lists
 * markets opens it through `HistoryButton`. At most one history is open at a time, and nothing is read until one
 * is opened: the panel inside it owns the request and is only mounted while the window is open.
 */
export function MarketHistoryProvider({ buttonLabel, description, panel, children }: MarketHistoryProviderProps) {
  const [market, setMarket] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  // The market stays set while the window plays its exit, so the content does not vanish first.
  const [open, setOpen] = useState(false);

  const show = useCallback((next: string, from: HTMLElement | null) => {
    opener.current = from;
    setMarket(next);
    setOpen(true);
  }, []);
  const api = useMemo<MarketHistoryApi>(() => ({ open: show, buttonLabel }), [show, buttonLabel]);

  return (
    <MarketHistoryContext.Provider value={api}>
      {children}
      {market && (
        <SocleDialog open={open} onOpenChange={setOpen} size="wide" title={marketText(market)} description={description(market)} returnFocusTo={opener}>
          {open && panel(market)}
        </SocleDialog>
      )}
    </MarketHistoryContext.Provider>
  );
}

/**
 * The button at the end of a market row that opens its hourly history. In a table row it is 24 px; in a row of the
 * heat grid (`rowSize`, the row's own height) it is exactly as tall as the row, so the button of one row never covers
 * its neighbour's, and its hit area grows sideways only.
 */
export function HistoryButton({ market, rowSize }: { market: string; rowSize?: number }) {
  const api = useContext(MarketHistoryContext);
  if (!api) return null;
  return (
    <PanelToolButton
      label={api.buttonLabel(market)}
      icon={<ChartLine size={14} aria-hidden />}
      aria-haspopup="dialog"
      data-capture-hide
      onClick={(event) => api.open(market, event.currentTarget)}
      style={rowSize ? { height: rowSize, width: rowSize } : undefined}
      className={rowSize ? "relative min-w-0 border-transparent px-0 after:absolute after:-inset-x-1.5 after:inset-y-0" : "relative h-6 w-6 min-w-6 border-transparent px-0 after:absolute after:-inset-2 max-[760px]:h-6 max-[760px]:w-6"}
    />
  );
}

/** The column of a market table that holds the history button, left out of a Capture image. */
export function historyColumn<T>(marketOf: (row: T) => string): DataTableColumn<T> {
  return {
    id: "history",
    header: "History",
    headerHidden: true,
    width: "28px",
    captureHide: true,
    cell: (row) => <HistoryButton market={marketOf(row)} />,
  };
}
