"use client";

import { useMemo, useState } from "react";
import { AlertBell } from "@/components/socle/AlertBell";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount, formatMarketPrice, formatPct } from "@/lib/formatters/numberFormatting";
import { usePerpsPriceHistory, type MarkPriceSeries, type PerpsPriceHistory, type PriceHistoryHours } from "@/services/perps";
import { hourText, marketText } from "../../shared/labels";
import { useMatchedReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { settleBlock } from "../../shared/useBlocksPanel";
import { changeOver, DEFAULT_PRICE_HOURS, PRICE_WINDOWS, seriesFigures, wordsOf } from "../model";
import { useReportedRead } from "../reads";
import { HistoryChart, HistoryShell } from "./HistoryChart";
import { lineView, sinceText } from "./lineView";

/** A young table and the odd missing hour are the normal state of a history: the legend counts the hours, so they do not make the panel partial. */
const ROUTINE: ReadonlySet<string> = new Set(["PRICE_HISTORY_WARMING", "PRICE_HISTORY_GAPS"]);
const pick = (answer: PerpsPriceHistory) => settleBlock(answer.series, ROUTINE);
const EXPECTED = ["liquidterminal"] as const;

/**
 * One market's price, hour by hour. The line is our own sample of the mark at the end of each hour, so it has no open,
 * high, low or volume, and an hour the service did not sample is a hole in the line, never a filled value. A market the
 * hourly table does not hold yet is one status line that says it is being recorded.
 */
export function PricePanel({ market, mark }: { market: string; mark: number | null }) {
  const [hours, setHours] = useState<PriceHistoryHours>(DEFAULT_PRICE_HOURS);
  const hook = usePerpsPriceHistory(market, hours);
  const read = useMatchedReadState(hook, (answer) => answer.hours === hours && answer.market.toLowerCase() === market.toLowerCase());
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: () => false });
  const block = read.data?.series ?? null;
  useReportedRead("price", block?.readAt ?? null);
  const view = lineView({ block, failed: read.hasError && !read.isLoading, market, subject: "Price history", warmingReason: "PRICE_HISTORY_WARMING", recording: "The mark is stored once an hour by the service, since its hourly table began." });
  const series: MarkPriceSeries | null = view.kind === "chart" ? view.series : null;
  const figures = useMemo(() => (series ? seriesFigures(series.times, series.markPx) : null), [series]);
  const control = <PanelSegment label="Price window" options={PRICE_WINDOWS.map((entry) => ({ value: String(entry.value), label: entry.label }))} value={String(hours)} onChange={(value) => setHours(Number(value) as PriceHistoryHours)} />;
  const words = wordsOf(PRICE_WINDOWS, hours);

  if (view.kind !== "chart" || !series || !figures) return <HistoryShell view={view} id="perps-mkt-price" title="Price" suffix="hourly mark" control={control} state={state} onRetry={read.refetch} />;
  const change = changeOver(figures);
  const missing = series.coverage.missingHours;
  const first = series.coverage.firstHourMs;
  const startsLate = first !== null && first > series.times[0];
  const claim = figures.last && figures.highest && figures.lowest ? `${marketText(market)} mark price over ${words}: ${formatMarketPrice(figures.lowest.value)} to ${formatMarketPrice(figures.highest.value)}, last ${formatMarketPrice(figures.last.value)}.` : undefined;

  return (
    <HistoryChart
      id="perps-mkt-price"
      title="Price"
      suffix="hourly mark"
      control={control}
      bell={<AlertBell preset={{ type: "price_cross", params: { coin: market }, label: `Alert on the price of ${marketText(market)}`, reference: mark === null ? undefined : { label: "Mark now", value: formatMarketPrice(mark) } }} />}
      capture={{ filename: "market-price", claim }}
      figures={figures}
      hours={hours}
      scale="fit"
      formatAxis={formatMarketPrice}
      formatTip={formatMarketPrice}
      measure="Mark price"
      windowWords={words}
      state={state}
      figureRow={
        <Figures>
          <Figure label="Last hour" value={formatMarketPrice(figures.last?.value)} sub={figures.last ? hourText(figures.last.time) : ""} />
          <Figure size="sm" label={`Change, ${words}`} value={formatPct(change, { signed: true, decimals: 2 })} sub="first hour to last" tone={change === null || change === 0 ? "neutral" : change > 0 ? "up" : "down"} />
          <Figure size="sm" label="Highest" value={formatMarketPrice(figures.highest?.value)} sub={figures.highest ? hourText(figures.highest.time) : ""} />
          <Figure size="sm" label="Lowest" value={formatMarketPrice(figures.lowest?.value)} sub={figures.lowest ? hourText(figures.lowest.time) : ""} />
        </Figures>
      }
      legend={
        <Legend>
          <span>Mark price at the end of each hour, not candles</span>
          <span>{`${formatCount(figures.present)} of ${formatCount(figures.windowHours)} hours${startsLate && first !== null ? `, recorded since ${sinceText(first)}` : ""}${missing > 0 ? `, ${formatCount(missing)} missing` : ""}`}</span>
          <span>Scale fitted to the window</span>
          {state.status === "stale" && <span>The copy of the history is older than expected</span>}
        </Legend>
      }
    />
  );
}
