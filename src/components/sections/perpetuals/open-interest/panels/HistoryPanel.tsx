"use client";

import { useMemo, useState } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { type OiHistoryHours, type OiRibbon, type OiScope, type OiSeries, type PerpsOiHistory } from "@/services/perps";
import type { ReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { HistoryChart, HistoryFiguresRow } from "../history/HistoryView";
import { DEFAULT_HOURS, HISTORY_METRICS, HISTORY_WINDOWS, historyFigures, historyIsWarming, marketCoverage, ribbonCount, scopeWords, SCOPES, windowWords, type HistoryMetric } from "../model";

/** The perimeter and window the group history is read for: owned by the page, which hands the same read to the Report. */
export interface HistorySelection {
  scope: OiScope;
  hours: OiHistoryHours;
}

export const DEFAULT_SELECTION: HistorySelection = { scope: "all", hours: DEFAULT_HOURS };

/** The read of the group history, already matched to the selection. */
export type HistoryRead = ReadState<PerpsOiHistory>;

const SOURCES = ["hyperliquid", "liquidterminal"] as const;
const pick = (answer: PerpsOiHistory) => answer.series;
// A series with no figure at all in the window (a table that has no row yet) has nothing to draw.
const isEmpty = (data: OiSeries) => data.coverage.present === 0;

/**
 * The hourly open interest of a perimeter (All, Native, HIP-3) over a window, or the volume over it. The series
 * sums only the markets the hourly table has a row for that hour: the panel says how many markets that is, against
 * the ribbon's count, and never calls the line a total unless the two are equal. While the table is being built the
 * panel is an empty panel that says so. The scale is fitted to the window and the legend says it.
 */
export function HistoryPanel({ read, ribbon, selection, onSelect }: { read: HistoryRead; ribbon: OiRibbon | null; selection: HistorySelection; onSelect: (change: Partial<HistorySelection>) => void }) {
  const { scope, hours } = selection;
  const [metric, setMetric] = useState<HistoryMetric>("oi");
  const answer = read.data;
  const state = useBlockPanel(read, pick, { expected: SOURCES, isEmpty });
  const series = answer?.series.data ?? null;
  const warming = answer !== null && answer.series.status === "unavailable" && historyIsWarming(answer.series.reasons);
  const figures = useMemo(() => (series ? historyFigures(series, metric) : null), [series, metric]);
  const of = ribbonCount(ribbon, scope);
  const coverage = useMemo(() => (series ? marketCoverage(series.markets, series.oiUsd, of) : null), [series, of]);

  // What the line is made of, in few words: the number of markets it sums against the number with open interest now.
  const markets = coverage ? (coverage.complete ? `all ${formatCount(coverage.last)} markets` : of === null ? `${formatCount(coverage.last)} markets` : `${formatCount(coverage.last)} of ${formatCount(of)} markets`) : "";
  const subject = `${scopeWords(scope)}${markets ? `, ${markets}` : ""}`;

  // One line in the image: the chart below needs the height a second line would take. The title's suffix, right above it, carries the count of markets for a perimeter; for All the claim says it too, because "all markets" would read as the total.
  const claimSubject = scope === "all" ? markets || "all markets" : scopeWords(scope);
  const claim =
    figures && figures.last && figures.change !== null && metric === "oi"
      ? `Open interest of ${claimSubject}: ${formatUsdFigure(figures.first?.value ?? null)} to ${formatUsdFigure(figures.last.value)}, ${formatPct(figures.change, { signed: true, decimals: 1 })} over ${windowWords(hours)}.`
      : undefined;

  return (
    <Panel
      id="perps-oi-history"
      title="History"
      suffix={markets ? `${markets}, hourly` : "hourly"}
      control={
        <>
          <PanelSegment label="Perimeter" options={SCOPES} value={scope} onChange={(value: OiScope) => onSelect({ scope: value })} />
          <PanelSegment label="Measure" options={HISTORY_METRICS} value={metric} onChange={setMetric} />
          <PanelSegment label="Window" options={HISTORY_WINDOWS.map((window) => ({ value: String(window.value), label: window.label }))} value={String(hours)} onChange={(value) => onSelect({ hours: Number(value) as OiHistoryHours })} />
        </>
      }
      controlWraps
      capture={{ filename: "open-interest-history", claim }}
      figures={figures && <HistoryFiguresRow figures={figures} hours={hours} />}
      legend={
        figures && (
          <Legend>
            <span>{coverage ? (coverage.complete ? `Sum of all ${formatCount(coverage.last)} markets with open interest` : `Sum of the ${of === null ? formatCount(coverage.last) : `${formatCount(coverage.last)} of ${formatCount(of)}`} markets that have an hourly history`) : scopeWords(scope)}</span>
            {coverage && coverage.min !== coverage.max && <span>{`${formatCount(coverage.min)} to ${formatCount(coverage.max)} markets by hour`}</span>}
            <span>{`${formatCount(figures.present)} of ${formatCount(figures.windowHours)} hours`}</span>
            <span>Scale fitted to the window</span>
          </Legend>
        )
      }
      emptyLabel={warming ? "Building the history" : "No hourly history yet"}
      skeleton="block"
      reserveHeight={380}
      {...state}
      status={warming ? "empty" : state.status}
    >
      {figures && <HistoryChart figures={figures} hours={hours} subject={subject} fill />}
    </Panel>
  );
}
