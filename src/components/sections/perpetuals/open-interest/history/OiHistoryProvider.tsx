"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { UNKNOWN_MARKET_REASON, usePerpsOiMarketHistory, type OiHistoryHours, type OiSeries, type PerpsOiHistory } from "@/services/perps";
import { marketText } from "../../shared/labels";
import { MarketHistoryProvider } from "../../shared/history/MarketHistory";
import { useMatchedReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { DEFAULT_HOURS, HISTORY_METRICS, HISTORY_WINDOWS, historyFigures, historyIsWarming, type HistoryMetric } from "../model";
import { HistoryChart, HistoryFiguresRow } from "./HistoryView";

const SOURCES = ["hyperliquid", "liquidterminal"] as const;
const pick = (answer: PerpsOiHistory) => answer.series;
const isEmpty = (data: OiSeries) => data.coverage.present === 0;

/**
 * One market's hourly open interest. It reads the route for ONE market and ONE window, and only while it is on
 * screen: the hook lives here, so nothing is asked before a visitor opens a history. A market the hourly table has
 * no row for (all but the largest ones) answers an empty series: the panel says so instead of drawing nothing.
 */
function MarketHistoryPanel({ market }: { market: string }) {
  const [hours, setHours] = useState<OiHistoryHours>(DEFAULT_HOURS);
  const [metric, setMetric] = useState<HistoryMetric>("oi");
  const hook = usePerpsOiMarketHistory(market, hours);
  const read = useMatchedReadState(hook, (answer) => answer.hours === hours && (answer.market ?? "").toLowerCase() === market.toLowerCase());
  const answer = read.data;
  const state = useBlockPanel(read, pick, { expected: SOURCES, isEmpty });
  const series = answer?.series.data ?? null;
  const warming = answer !== null && answer.series.status === "unavailable" && historyIsWarming(answer.series.reasons);
  const unknown = answer !== null && answer.series.reasons.includes(UNKNOWN_MARKET_REASON);
  const figures = useMemo(() => (series ? historyFigures(series, metric) : null), [series, metric]);

  return (
    <Panel
      id="perps-oi-market-history"
      title="Hourly open interest"
      suffix={metric === "oi" ? "dollars" : "volume over open interest"}
      capture={false}
      control={
        <>
          <PanelSegment label="Measure" options={HISTORY_METRICS} value={metric} onChange={setMetric} />
          <PanelSegment label="Window" options={HISTORY_WINDOWS.map((window) => ({ value: String(window.value), label: window.label }))} value={String(hours)} onChange={(value) => setHours(Number(value) as OiHistoryHours)} />
        </>
      }
      controlWraps
      emptyLabel={unknown ? "This market is not in the list" : warming ? "Building the history" : "No hourly history for this market yet"}
      figures={figures && <HistoryFiguresRow figures={figures} hours={hours} />}
      legend={
        figures && (
          <Legend>
            <span>{`${formatCount(figures.present)} of ${formatCount(figures.windowHours)} hours`}</span>
            <span>Scale fitted to the window</span>
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={300}
      {...state}
      status={unknown || warming ? "empty" : state.status}
    >
      {figures && <HistoryChart figures={figures} hours={hours} subject={marketText(market)} />}
    </Panel>
  );
}

/** The window of a market's open interest history, shared by every panel of the tab that lists markets. */
export function OiHistoryProvider({ children }: { children: ReactNode }) {
  return (
    <MarketHistoryProvider
      buttonLabel={(market) => `Open interest history of ${marketText(market)}`}
      description={(market) => `The hourly open interest of ${marketText(market)}, in dollars, or its 24 hour volume over it, over 24 hours to 1 year.`}
      panel={(market) => <MarketHistoryPanel key={market} market={market} />}
    >
      {children}
    </MarketHistoryProvider>
  );
}
