"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { UNKNOWN_MARKET_REASON, usePerpsPositioningCoin, type PerpsPositioningCoin, type PositioningCoinSeries, type PositioningHours, type PositioningSeries } from "@/services/perps";
import { marketText } from "../../shared/labels";
import { MarketHistoryProvider } from "../../shared/history/MarketHistory";
import { useMatchedReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { coinNotCovered, COHORT_NOT_MARKET, DEFAULT_HOURS, HISTORY_METRICS, HISTORY_WINDOWS, historyFigures, historyIsWarming, type HistoryMetric } from "../model";
import { HistoryChart, HistoryFiguresRow } from "./HistoryView";

const SOURCES = ["hypedexer", "liquidterminal"] as const;
const pick = (answer: PerpsPositioningCoin) => answer.series;
const isEmpty = (data: PositioningCoinSeries) => data.coverage.present === 0;

/**
 * One coin's series in the shape of the cohort's own, so the same chart and figures draw it. The wallets holding
 * the coin take the place of the cohort's size (the tip says "Wallets"), and nobody enters or leaves a coin here.
 */
function asSeries(series: PositioningCoinSeries): PositioningSeries {
  const none = series.times.map(() => null);
  return {
    times: series.times,
    longNotional: series.longNotional,
    shortNotional: series.shortNotional,
    netNotional: series.netNotional,
    longShare: series.longShare,
    tradersScanned: series.traderCount,
    cohortSize: series.traderCount,
    entered: none,
    left: none,
    gaps: series.gaps,
    coverage: series.coverage,
    summary: null,
  };
}

/**
 * What the cohort held on ONE coin, hour by hour. It reads the route for ONE coin and ONE window, and only while
 * it is on screen: the hook lives here, so nothing is asked before a visitor opens a history. An hour with fewer
 * than three wallets on the coin is not stored: the line breaks there, and a table that is still being built
 * answers an empty panel that says so.
 */
function CoinHistoryPanel({ market }: { market: string }) {
  const [hours, setHours] = useState<PositioningHours>(DEFAULT_HOURS);
  const [metric, setMetric] = useState<HistoryMetric>("share");
  const hook = usePerpsPositioningCoin(market, hours);
  const read = useMatchedReadState(hook, (answer) => answer.hours === hours && answer.market.toLowerCase() === market.toLowerCase());
  const answer = read.data;
  const state = useBlockPanel(read, pick, { expected: SOURCES, isEmpty });
  const series = answer?.series.data ?? null;
  const reasons = answer?.series.reasons ?? [];
  const warming = answer !== null && answer.series.status === "unavailable" && historyIsWarming(reasons);
  const notCovered = answer !== null && coinNotCovered(reasons);
  const unknown = answer !== null && reasons.includes(UNKNOWN_MARKET_REASON);
  const figures = useMemo(() => (series ? historyFigures(asSeries(series), metric) : null), [series, metric]);

  return (
    <Panel
      id="perps-pos-coin-history"
      title="Cohort on one coin"
      suffix={metric === "share" ? "long share" : "net exposure"}
      capture={false}
      control={
        <>
          <PanelSegment label="Measure" options={HISTORY_METRICS} value={metric} onChange={setMetric} />
          <PanelSegment label="Window" options={HISTORY_WINDOWS.map((window) => ({ value: String(window.value), label: window.label }))} value={String(hours)} onChange={(value) => setHours(Number(value) as PositioningHours)} />
        </>
      }
      controlWraps
      emptyLabel={unknown ? "This coin is not in the list" : notCovered ? "Native markets only" : warming ? "Building the history" : "No hourly history for this coin yet"}
      figures={figures && <HistoryFiguresRow figures={figures} hours={hours} />}
      legend={
        figures && (
          <Legend>
            <span>{`${formatCount(figures.present)} of ${formatCount(figures.windowHours)} hours`}</span>
            <span>Hours with fewer than three wallets are not stored</span>
            <span>Scale fitted to the window</span>
            <span>{COHORT_NOT_MARKET}</span>
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={300}
      {...state}
      status={unknown || notCovered || warming ? "empty" : state.status}
    >
      {figures && <HistoryChart figures={figures} hours={hours} subject={`the cohort on ${marketText(market)}`} />}
    </Panel>
  );
}

/** The window of a coin's history, shared by every panel of the tab that lists coins. */
export function PositioningHistoryProvider({ children }: { children: ReactNode }) {
  return (
    <MarketHistoryProvider
      buttonLabel={(market) => `Positioning history of ${marketText(market)}`}
      description={(market) => `What the cohort of top traders held on ${marketText(market)}, hour by hour over 24 hours to 30 days: its long share, or its net exposure in dollars.`}
      panel={(market) => <CoinHistoryPanel key={market} market={market} />}
    >
      {children}
    </MarketHistoryProvider>
  );
}
