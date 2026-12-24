"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { LineChart } from "@/components/socle/charts/LineChart";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { UNKNOWN_MARKET_REASON, usePerpsLiquidityHistory, type LiquidityBandBp, type LiquidityHistoryHours, type LiquiditySeries, type PerpsLiquidityHistory } from "@/services/perps";
import { hourText, marketText } from "../../shared/labels";
import { useMatchedReadState, type ReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { NoData } from "../../shared/checkup/NoData";
import { bpText, BAND_OPTIONS, costSize, COST_SIZES, hasCostHistory, historyFigures, historyIsWarming, historyMarks, historyValues, HISTORY_WINDOWS, MIN_HOURS_TO_DRAW, windowWords, type HistoryMeasure, type HistorySelection, type LiquidityMarket } from "../model";
import { settled } from "../useLiquidityPanel";
import { StatusLine } from "../../shared/checkup/StatusLine";

export type HistoryRead = ReadState<PerpsLiquidityHistory>;

/** The history of the selected market and window, read only while this component is mounted (see `usePerpsLiquidityHistory`). */
export function HistoryProbe({ market, hours, onRead, children }: { market: string; hours: LiquidityHistoryHours; onRead?: (readAt: number | null) => void; children: (read: HistoryRead) => ReactNode }) {
  const hook = usePerpsLiquidityHistory(market, hours);
  const read = useMatchedReadState(hook, (answer) => answer.hours === hours && answer.market.toLowerCase() === market.toLowerCase());
  // The page's "updated" is the newest read of any panel, the history's included.
  const readAt = read.data?.series.readAt ?? null;
  useEffect(() => onRead?.(readAt), [readAt, onRead]);
  return <>{children(read)}</>;
}

/** What the history is: a chart to draw, or one line that says why there is none. */
export type HistoryView =
  | { kind: "chart"; series: LiquiditySeries }
  | { kind: "loading" }
  | { kind: "line"; title: string; text: string; retry: boolean };

/** The first hour recorded as a status line writes it: `21 Nov 19:00 UTC`. */
const since = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)} UTC`;

/**
 * Decides what the history shows. A table with no hour, or fewer hours than a line needs, is one status line that
 * says what is missing and since when it is being recorded; a failed read is a line with a Retry; a market the list
 * does not know says so. A series with enough hours is drawn, holes as holes.
 */
export function historyView(read: HistoryRead, market: string): HistoryView {
  const answer = read.data;
  if (!answer) return read.hasError && !read.isLoading ? { kind: "line", title: "History unavailable", text: `The hourly history of ${marketText(market)} could not be read.`, retry: true } : { kind: "loading" };
  const block = settled(answer.series);
  if (block.reasons.includes(UNKNOWN_MARKET_REASON)) return { kind: "line", title: "No history", text: `${marketText(market)} is not in the list of markets.`, retry: false };
  if (block.status === "unavailable" || block.data === null) {
    return historyIsWarming(block.reasons)
      ? { kind: "line", title: "History is being recorded", text: `No hour of ${marketText(market)} is stored yet. The books are stored hour by hour from the day this page went live, and a chart shows from the ${MIN_HOURS_TO_DRAW}th hour.`, retry: false }
      : { kind: "line", title: "History unavailable", text: `The hourly history of ${marketText(market)} has no copy to read yet.`, retry: true };
  }
  const { coverage } = block.data;
  if (coverage.present < MIN_HOURS_TO_DRAW) {
    return { kind: "line", title: "History is being recorded", text: `${formatCount(coverage.present)} ${coverage.present === 1 ? "hour" : "hours"} of ${marketText(market)} stored${coverage.firstHourMs === null ? "" : `, since ${since(coverage.firstHourMs)}`}. A chart shows from the ${MIN_HOURS_TO_DRAW}th hour.`, retry: false };
  }
  return { kind: "chart", series: block.data };
}

/** A history that is not a chart: the status line (or nothing while it loads). */
export function HistoryLine({ view, markets, market, onMarket, onRetry }: { view: HistoryView; markets: readonly LiquidityMarket[]; market: string; onMarket: (market: string) => void; onRetry: () => void }) {
  if (view.kind !== "line") return null;
  return (
    <StatusLine
      title={view.title}
      action={view.retry ? { label: "Retry", onClick: onRetry } : undefined}
      control={<PanelSelect label="Market" value={market} onChange={onMarket} options={markets.map((entry) => ({ value: entry.id, label: marketText(entry.id) }))} />}
    >
      {view.text}
    </StatusLine>
  );
}

const measureLabel: Record<HistoryMeasure, string> = { spread: "Spread", depth: "Depth", cost: "Cost" };

/** The unit sentence of the chart, for the legend and the accessible name. */
function measureWords(selection: HistorySelection): string {
  if (selection.measure === "spread") return "Spread in basis points of the mid";
  if (selection.measure === "depth") return `Depth, both sides within ${selection.band} bp`;
  return `Cost of a ${costSize(selection.size).label} market order in basis points, the mean of a buy and a sell`;
}

/**
 * One market's hourly liquidity: the spread, the depth within a band (both sides together) or the cost of an order
 * size, over 24 hours, 7 days or 30 days. Hours with no figure are holes in the line, never zeros. The figures name
 * the median of the window, the last hour, the highest and the lowest hour, and "Book now": the market's current
 * read, which has its own time.
 */
/** The chart's height in px: what the image of the panel can hold whole beside its figures. */
const HISTORY_CHART_HEIGHT = 220;

export function HistoryPanel({ read, view, markets, live, selection, onSelect }: { read: HistoryRead; view: HistoryView; markets: readonly LiquidityMarket[]; live: LiquidityMarket | null; selection: HistorySelection; onSelect: (change: Partial<HistorySelection>) => void }) {
  const { market, hours, measure, band, size } = selection;
  const state = useBlockPanel(read, (answer) => settled(answer.series), { expected: ["liquidterminal"], isEmpty: () => false });
  const series = view.kind === "chart" ? view.series : null;
  const costOffered = series ? hasCostHistory(series) : false;
  // A measure the series has no figure for is not offered; if the chosen one went away the chart falls back to the spread.
  const effective: HistoryMeasure = measure === "cost" && !costOffered ? "spread" : measure;
  const figures = useMemo(() => (series ? historyFigures(series, historyValues(series, effective, band, size)) : null), [series, effective, band, size]);
  const marks = useMemo(() => (figures ? historyMarks(figures.times, hours).map((mark) => ({ index: mark.index, label: mark.clock ? formatUtcClock(mark.time) : formatUtcDay(mark.time) })) : []), [figures, hours]);
  const active = { ...selection, measure: effective };
  const isDepth = effective === "depth";
  const text = (value: number | null) => (value === null ? "" : isDepth ? formatUsdFigure(value) : `${bpText(value)} bp`);

  const nowValue = (): { value: ReactNode; sub: string } => {
    if (!live) return { value: <NoData reason="This market has no book read yet" />, sub: "" };
    const at = `read ${formatUtcClock(live.row.readAt)} UTC`;
    if (effective === "spread") return { value: live.row.spreadBp === null ? <NoData reason="The book gave no spread" /> : `${bpText(live.row.spreadBp)} bp`, sub: at };
    if (isDepth) {
      const total = live.row.bands[band].totalUsd;
      return { value: total === null ? <NoData reason="No book read reaches this band" /> : formatUsdFigure(total), sub: at };
    }
    const cost = live.cost?.costBps?.[size] ?? null;
    return { value: cost === null ? <NoData reason="No order cost read for this market" /> : `${bpText(cost)} bp`, sub: live.cost?.readAt ? `read ${formatUtcClock(live.cost.readAt)} UTC` : "" };
  };
  const now = nowValue();
  const missing = series?.coverage.missingHours ?? 0;
  const first = series?.coverage.firstHourMs ?? null;
  const startsLate = series !== null && first !== null && first > series.times[0];
  // One line in the image: the chart below needs the height a second line would take.
  const subject = isDepth ? `depth within ${band} bp` : effective === "cost" ? `${costSize(size).label} order cost` : "spread";
  const claim = figures && figures.median !== null && figures.highest && figures.lowest ? `${marketText(market)} ${subject}, ${windowWords(hours)}: median ${text(figures.median)}, ${text(figures.lowest.value)} to ${text(figures.highest.value)}.` : undefined;

  return (
    <Panel
      id="perps-lq-history"
      title="Liquidity history"
      suffix={`${marketText(market)}, hourly`}
      control={
        <>
          <PanelSelect label="Market" value={market} onChange={(value) => onSelect({ market: value })} options={markets.map((entry) => ({ value: entry.id, label: marketText(entry.id) }))} />
          <PanelSegment
            label="Measure"
            options={(["spread", "depth", ...(costOffered ? ["cost"] : [])] as HistoryMeasure[]).map((value) => ({ value, label: measureLabel[value] }))}
            value={effective}
            onChange={(value: HistoryMeasure) => onSelect({ measure: value })}
          />
          {isDepth && <PanelSegment label="Band" options={BAND_OPTIONS} value={String(band)} onChange={(value) => onSelect({ band: Number(value) as LiquidityBandBp })} />}
          {effective === "cost" && <PanelSegment label="Order size" options={COST_SIZES.map((entry) => ({ value: entry.value, label: entry.label }))} value={size} onChange={(value) => onSelect({ size: value })} />}
          <PanelSegment label="Window" options={HISTORY_WINDOWS.map((entry) => ({ value: String(entry.value), label: entry.label }))} value={String(hours)} onChange={(value) => onSelect({ hours: Number(value) as LiquidityHistoryHours })} />
        </>
      }
      controlWraps
      capture={{ filename: "liquidity-history", claim }}
      figures={
        figures && (
          <Figures>
            <Figure label="Median" value={text(figures.median)} sub={windowWords(hours)} />
            <Figure size="sm" label="Last hour" value={text(figures.last?.value ?? null)} sub={figures.last ? hourText(figures.last.time) : ""} />
            <Figure size="sm" label="Highest" value={text(figures.highest?.value ?? null)} sub={figures.highest ? hourText(figures.highest.time) : ""} />
            <Figure size="sm" label="Lowest" value={text(figures.lowest?.value ?? null)} sub={figures.lowest ? hourText(figures.lowest.time) : ""} />
            <Figure size="sm" label="Book now" value={now.value} sub={now.sub} />
          </Figures>
        )
      }
      legend={
        figures && (
          <Legend>
            <span>{measureWords(active)}</span>
            <span>{`${formatCount(figures.present)} of ${formatCount(figures.windowHours)} hours${startsLate && first !== null ? `, recorded since ${since(first)}` : ""}${missing > 0 ? `, ${formatCount(missing)} missing` : ""}`}</span>
            {isDepth && <span>Lower bound where a book is aggregated</span>}
            {isDepth && <span>Scale fitted to the window</span>}
            {state.status === "stale" && <span>The copy of the history is older than expected</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={320}
      {...state}
    >
      {figures && (
        <LineChart
          values={figures.values}
          marks={marks}
          height={HISTORY_CHART_HEIGHT}
          scale={isDepth ? "fit" : "zero"}
          formatValue={(value) => (isDepth ? formatUsdAxis(value) : String(Number(value.toFixed(2))))}
          label={`${measureWords(active)} of ${marketText(market)}, hourly, over ${windowWords(hours)}`}
          describe={(index) => `${hourText(figures.times[index])}, ${figures.values[index] === null ? "no figure" : text(figures.values[index])}`}
          tip={(index) => (
            <>
              <TipTitle>{hourText(figures.times[index])}</TipTitle>
              <TipLine>
                <TipFigure label={measureLabel[effective]} value={figures.values[index] === null ? "no figure this hour" : text(figures.values[index])} />
              </TipLine>
            </>
          )}
        />
      )}
    </Panel>
  );
}
