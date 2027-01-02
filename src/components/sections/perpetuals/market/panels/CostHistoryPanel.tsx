"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { usePerpsLiquidityHistory, type LiquidityHistoryHours, type LiquiditySeries, type PerpsLiquidityHistory } from "@/services/perps";
import { hourText, marketText } from "../../shared/labels";
import { useMatchedReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { bpText, DEFAULT_BAND, DEFAULT_COST_SIZE, hasCostHistory, historyValues, HISTORY_WINDOWS, windowWords as liquidityWindowWords, type HistoryMeasure } from "../../liquidity/model";
import { settled } from "../../liquidity/useLiquidityPanel";
import { liquidityDoor, seriesFigures } from "../model";
import { useReportedRead } from "../reads";
import { HistoryChart, HistoryShell } from "./HistoryChart";
import { lineView, sinceText } from "./lineView";

const pick = (answer: PerpsLiquidityHistory) => settled(answer.series);
const EXPECTED = ["liquidterminal"] as const;

const MEASURES: ReadonlyArray<{ value: HistoryMeasure; label: string }> = [
  { value: "spread", label: "Spread" },
  { value: "depth", label: "Depth" },
  { value: "cost", label: "Cost" },
];

/**
 * The market's hourly spread, depth within 50 bp, or cost of a $100K order. The books of the past are not kept by any
 * provider, so the service stores them hour by hour from the day the page went live: a market with fewer than six
 * hours stored is one status line. An hour with no figure is a hole in the line.
 */
export function CostHistoryPanel({ market }: { market: string }) {
  const [hours, setHours] = useState<LiquidityHistoryHours>(168);
  const [measure, setMeasure] = useState<HistoryMeasure>("spread");
  const hook = usePerpsLiquidityHistory(market, hours);
  const read = useMatchedReadState(hook, (answer) => answer.hours === hours && answer.market.toLowerCase() === market.toLowerCase());
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: () => false });
  const block = read.data ? settled(read.data.series) : null;
  useReportedRead("cost-history", block?.readAt ?? null);
  const view = lineView({ block, failed: read.hasError && !read.isLoading, market, subject: "Cost history", warmingReason: "LIQUIDITY_HISTORY_WARMING", recording: "No provider keeps the books of the past: the service stores them hour by hour from the day this page went live." });
  const series: LiquiditySeries | null = view.kind === "chart" ? view.series : null;
  const offered: HistoryMeasure = measure === "cost" && series && !hasCostHistory(series) ? "spread" : measure;
  const values = useMemo(() => (series ? historyValues(series, offered, DEFAULT_BAND, DEFAULT_COST_SIZE) : null), [series, offered]);
  const figures = useMemo(() => (series && values ? seriesFigures(series.times, values) : null), [series, values]);
  const control = (
    <>
      <PanelSegment label="Measure" options={MEASURES.filter((entry) => entry.value !== "cost" || !series || hasCostHistory(series))} value={offered} onChange={setMeasure} />
      <PanelSegment label="Cost window" options={HISTORY_WINDOWS.map((entry) => ({ value: String(entry.value), label: entry.label }))} value={String(hours)} onChange={(value) => setHours(Number(value) as LiquidityHistoryHours)} />
    </>
  );
  if (view.kind !== "chart" || !series || !figures) return <HistoryShell view={view} id="perps-mkt-cost-history" title="Cost history" suffix="hourly" control={control} state={state} onRetry={read.refetch} />;

  const isDepth = offered === "depth";
  const text = (value: number | null) => (value === null ? "" : isDepth ? formatUsdFigure(value) : `${bpText(value)} bp`);
  const subject = isDepth ? `depth within ${DEFAULT_BAND} bp` : offered === "cost" ? "cost of a $100K order" : "spread";
  const words = liquidityWindowWords(hours);
  const missing = series.coverage.missingHours;
  const first = series.coverage.firstHourMs;
  const startsLate = first !== null && first > series.times[0];
  const claim = figures.mean !== null && figures.highest && figures.lowest ? `${marketText(market)} ${subject}, ${words}: from ${text(figures.lowest.value)} to ${text(figures.highest.value)}.` : undefined;
  return (
    <HistoryChart
      id="perps-mkt-cost-history"
      door={liquidityDoor(market)}
      title="Cost history"
      suffix="hourly"
      control={control}
      capture={{ filename: "market-cost-history", claim }}
      figures={figures}
      hours={hours}
      scale={isDepth ? "fit" : "zero"}
      formatAxis={(value) => (isDepth ? formatUsdAxis(value) : String(Number(value.toFixed(2))))}
      formatTip={text}
      measure={offered === "spread" ? "Spread" : offered === "depth" ? "Depth" : "Cost"}
      windowWords={words}
      state={state}
      figureRow={
        <Figures>
          <Figure label="Last hour" value={text(figures.last?.value ?? null)} sub={figures.last ? hourText(figures.last.time) : ""} />
          <Figure size="sm" label="Average" value={text(figures.mean)} sub={words} />
          <Figure size="sm" label="Highest" value={text(figures.highest?.value ?? null)} sub={figures.highest ? hourText(figures.highest.time) : ""} />
          <Figure size="sm" label="Lowest" value={text(figures.lowest?.value ?? null)} sub={figures.lowest ? hourText(figures.lowest.time) : ""} />
        </Figures>
      }
      legend={
        <Legend>
          <span>{isDepth ? "Depth, both sides, within 50 bp (a lower bound where a book is aggregated)" : offered === "cost" ? "Cost in basis points of the mid, mean of a buy and a sell" : "Spread in basis points of the mid"}</span>
          <span>{`${formatCount(figures.present)} of ${formatCount(figures.windowHours)} hours${startsLate && first !== null ? `, recorded since ${sinceText(first)}` : ""}${missing > 0 ? `, ${formatCount(missing)} missing` : ""}`}</span>
          {state.status === "stale" && <span>The copy of the history is older than expected</span>}
        </Legend>
      }
    />
  );
}
