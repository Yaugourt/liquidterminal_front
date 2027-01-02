"use client";

import { useMemo, useState } from "react";
import { AlertBell } from "@/components/socle/AlertBell";
import { LineChart } from "@/components/socle/charts/LineChart";
import { splitMarketId } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatFundingYearPercent, formatPct, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import {
  usePerpsFundingHistory,
  usePerpsOiMarketHistory,
  type FundingHistoryDays,
  type FundingHourlySeries,
  type OiHistoryHours,
  type OiSeries,
  type PerpsFundingHistory,
  type PerpsOiHistory,
} from "@/services/perps";
import { doorToTab, hourText, marketText } from "../../shared/labels";
import { useMatchedReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { settleBlock } from "../../shared/useBlocksPanel";
import { coinFigures } from "../charts-model";
import { axisMarksOf, changeOver, DEFAULT_FUNDING_DAYS, DEFAULT_OI_HOURS, FUNDING_WINDOWS, fundingYearValues, longsPaid, OI_WINDOWS, seriesFigures, wordsOf, type SeriesFigures } from "../model";
import { useReportedRead } from "../reads";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { HistoryChart, HistoryShell } from "./HistoryChart";
import { lineView, sinceText } from "./lineView";

export type RateMeasure = "funding" | "oi";

const MEASURES: ReadonlyArray<{ value: RateMeasure; label: string }> = [
  { value: "funding", label: "Funding" },
  { value: "oi", label: "Open interest" },
];

/** A young table and the odd missing hour are the normal state of a history: the legend counts the hours, so they do not make the panel partial. */
const FUNDING_ROUTINE: ReadonlySet<string> = new Set(["FUNDING_HISTORY_WARMING", "FUNDING_HISTORY_GAPS"]);
const OI_ROUTINE: ReadonlySet<string> = new Set(["OI_HISTORY_WARMING", "OI_HISTORY_GAPS"]);
const fundingPick = (answer: PerpsFundingHistory) => settleBlock(answer.series, FUNDING_ROUTINE);
const oiPick = (answer: PerpsOiHistory) => settleBlock(answer.series, OI_ROUTINE);
const FUNDING_SOURCES = ["liquidterminal", "hyperliquid"] as const;
const OI_SOURCES = ["liquidterminal"] as const;
/** The coins line under the dollar one: lower, it is read for its shape beside the other. */
const COINS_HEIGHT = 160;

/** A tick of the funding scale: whole percent, one decimal when the scale is narrow. */
const fundingTick = (value: number) => (value === 0 ? "0%" : formatPct(value, { from: "percent", signed: true, decimals: Math.abs(value) < 10 && !Number.isInteger(value) ? 1 : 0 }));

/** Funding and open interest of the market, hour by hour: one panel, one switch, and the history of the chosen one only is read. */
export function RatesPanel({ market, fundingYr }: { market: string; fundingYr: number | null }) {
  const [measure, setMeasure] = useState<RateMeasure>("funding");
  const measureControl = <PanelSegment label="Measure" options={MEASURES} value={measure} onChange={setMeasure} />;
  return measure === "funding" ? <FundingChart market={market} fundingYr={fundingYr} measureControl={measureControl} /> : <OiChart market={market} measureControl={measureControl} />;
}

function FundingChart({ market, fundingYr, measureControl }: { market: string; fundingYr: number | null; measureControl: React.ReactNode }) {
  const [days, setDays] = useState<FundingHistoryDays>(DEFAULT_FUNDING_DAYS);
  const hook = usePerpsFundingHistory(market, days);
  const read = useMatchedReadState(hook, (answer) => answer.days === days && answer.market.toLowerCase() === market.toLowerCase());
  const state = useBlockPanel(read, fundingPick, { expected: FUNDING_SOURCES, isEmpty: () => false });
  const block = read.data?.series ?? null;
  useReportedRead("funding", block?.readAt ?? null);
  const view = lineView({ block, failed: read.hasError && !read.isLoading, market, subject: "Funding history", warmingReason: "FUNDING_HISTORY_WARMING", recording: "The rates are stored hour by hour by the service, from its hourly table." });
  const series: FundingHourlySeries | null = view.kind === "chart" ? view.series : null;
  const values = useMemo(() => (series ? fundingYearValues(series) : null), [series]);
  const figures = useMemo(() => (series && values ? seriesFigures(series.times, values) : null), [series, values]);
  const control = (
    <>
      {measureControl}
      <PanelSegment label="Funding window" options={FUNDING_WINDOWS.map((entry) => ({ value: String(entry.value), label: entry.label }))} value={String(days)} onChange={(value) => setDays(Number(value) as FundingHistoryDays)} />
    </>
  );
  if (view.kind !== "chart" || !series || !figures) return <HistoryShell view={view} id="perps-mkt-rates" title="Funding" suffix="annualized" control={control} state={state} onRetry={read.refetch} />;

  const words = wordsOf(FUNDING_WINDOWS, days);
  const paid = longsPaid(series);
  const missing = series.coverage.missingHours;
  const first = series.coverage.firstHourMs;
  const startsLate = first !== null && first > series.times[0];
  const claim = figures.mean !== null && figures.highest && figures.lowest ? `${marketText(market)} funding over ${words}: average ${formatFundingYearPercent(figures.mean)} a year, ${formatFundingYearPercent(figures.lowest.value)} to ${formatFundingYearPercent(figures.highest.value)}.` : undefined;
  return (
    <HistoryChart
      id="perps-mkt-rates"
      door={doorToTab("Funding")}
      title="Funding"
      suffix="annualized"
      control={control}
      bell={<AlertBell preset={{ type: "funding", params: { coin: market }, label: `Alert on extreme funding of ${marketText(market)}`, reference: fundingYr === null ? undefined : { label: "Funding now", value: `${formatFundingYearPercent(fundingYr)} a year` } }} />}
      capture={{ filename: "market-funding", claim }}
      figures={figures}
      hours={days * 24}
      scale="zero"
      formatAxis={fundingTick}
      formatTip={formatFundingYearPercent}
      measure="Funding a year"
      windowWords={words}
      state={state}
      figureRow={
        <Figures>
          <Figure label="Last hour" value={formatFundingYearPercent(figures.last?.value)} sub={figures.last ? hourText(figures.last.time) : ""} />
          <Figure size="sm" label="Average" value={formatFundingYearPercent(figures.mean)} sub={words} />
          <Figure size="sm" label="Highest" value={formatFundingYearPercent(figures.highest?.value)} sub={figures.highest ? hourText(figures.highest.time) : ""} />
          <Figure size="sm" label="Lowest" value={formatFundingYearPercent(figures.lowest?.value)} sub={figures.lowest ? hourText(figures.lowest.time) : ""} />
          <Figure size="sm" label="Longs paid" value={formatShare(paid.hours, paid.of)} sub={`${formatCount(paid.hours)} of ${formatCount(paid.of)} hours`} />
        </Figures>
      }
      legend={
        <Legend>
          <span>Positive: longs pay shorts</span>
          <span>{`${formatCount(figures.present)} of ${formatCount(figures.windowHours)} hours${startsLate && first !== null ? `, recorded since ${sinceText(first)}` : ""}${missing > 0 ? `, ${formatCount(missing)} missing` : ""}`}</span>
          {state.status === "stale" && <span>The copy of the history is older than expected</span>}
        </Legend>
      }
    />
  );
}

function OiChart({ market, measureControl }: { market: string; measureControl: React.ReactNode }) {
  const [hours, setHours] = useState<OiHistoryHours>(DEFAULT_OI_HOURS);
  const hook = usePerpsOiMarketHistory(market, hours);
  const read = useMatchedReadState(hook, (answer) => answer.hours === hours && (answer.market ?? "").toLowerCase() === market.toLowerCase());
  const state = useBlockPanel(read, oiPick, { expected: OI_SOURCES, isEmpty: () => false });
  const block = read.data?.series ?? null;
  useReportedRead("oi", block?.readAt ?? null);
  const view = lineView({ block, failed: read.hasError && !read.isLoading, market, subject: "Open interest history", warmingReason: "OI_HISTORY_WARMING", recording: "The open interest is stored hour by hour by the service, from its hourly table." });
  const series: OiSeries | null = view.kind === "chart" ? view.series : null;
  const figures = useMemo(() => (series ? seriesFigures(series.times, series.oiUsd) : null), [series]);
  const coins = useMemo(() => (series ? coinFigures(series) : null), [series]);
  const unit = splitMarketId(market).name;
  const control = (
    <>
      {measureControl}
      <PanelSegment label="Open interest window" options={OI_WINDOWS.map((entry) => ({ value: String(entry.value), label: entry.label }))} value={String(hours)} onChange={(value) => setHours(Number(value) as OiHistoryHours)} />
    </>
  );
  if (view.kind !== "chart" || !series || !figures) return <HistoryShell view={view} id="perps-mkt-rates" title="Open interest" suffix="hourly" control={control} state={state} onRetry={read.refetch} />;

  const words = wordsOf(OI_WINDOWS, hours);
  const change = changeOver(figures);
  const coinChange = coins ? changeOver(coins) : null;
  const missing = series.coverage.missingHours;
  const first = series.coverage.firstHourMs;
  const startsLate = first !== null && first > series.times[0];
  const claim = figures.last && figures.highest && figures.lowest ? `${marketText(market)} open interest over ${words}: ${formatUsdFigure(figures.lowest.value)} to ${formatUsdFigure(figures.highest.value)}, last ${formatUsdFigure(figures.last.value)}.` : undefined;
  return (
    <HistoryChart
      id="perps-mkt-rates"
      door={doorToTab("Open interest")}
      title="Open interest"
      suffix="hourly"
      control={control}
      bell={<AlertBell preset={{ type: "oi_surge", params: { coin: market }, label: `Alert on an open interest surge of ${marketText(market)}` }} />}
      capture={{ filename: "market-open-interest", claim }}
      figures={figures}
      hours={hours}
      scale="fit"
      formatAxis={formatUsdAxis}
      formatTip={formatUsdFigure}
      measure="Open interest"
      windowWords={words}
      state={state}
      below={coins && <CoinsChart figures={coins} hours={hours} unit={unit} windowWords={words} />}
      figureRow={
        <Figures>
          <Figure label="Last hour" value={formatUsdFigure(figures.last?.value)} sub={figures.last ? hourText(figures.last.time) : ""} />
          <Figure size="sm" label={`Change, ${words}`} value={formatPct(change, { signed: true, decimals: 1 })} sub="first hour to last" tone={change === null || change === 0 ? "neutral" : change > 0 ? "up" : "down"} />
          {coins && <Figure size="sm" label={`Change in ${unit}`} value={formatPct(coinChange, { signed: true, decimals: 1 })} sub="positions, price aside" tone={coinChange === null || coinChange === 0 ? "neutral" : coinChange > 0 ? "up" : "down"} />}
          <Figure size="sm" label="Highest" value={formatUsdFigure(figures.highest?.value)} sub={figures.highest ? hourText(figures.highest.time) : ""} />
          <Figure size="sm" label="Lowest" value={formatUsdFigure(figures.lowest?.value)} sub={figures.lowest ? hourText(figures.lowest.time) : ""} />
        </Figures>
      }
      legend={
        <Legend>
          <span>{coins ? `Dollars at the mark of each hour; ${unit} as open at each hourly sample` : "Dollars at the mark of each hour"}</span>
          <span>{`${formatCount(figures.present)} of ${formatCount(figures.windowHours)} hours${startsLate && first !== null ? `, recorded since ${sinceText(first)}` : ""}${missing > 0 ? `, ${formatCount(missing)} missing` : ""}`}</span>
          <span>Scale fitted to the window</span>
          {state.status === "stale" && <span>The copy of the history is older than expected</span>}
        </Legend>
      }
    />
  );
}

/** The same hours in the market's own unit: a line that stays flat while the dollar one moves says the move was the price. */
function CoinsChart({ figures, hours, unit, windowWords }: { figures: SeriesFigures; hours: number; unit: string; windowWords: string }) {
  const marks = useMemo(() => axisMarksOf(figures.times, hours).map((mark) => ({ index: mark.index, label: mark.clock ? formatUtcClock(mark.time) : formatUtcDay(mark.time) })), [figures.times, hours]);
  const amount = (value: number) => formatUsdFigure(value).replace("$", "");
  const reading = (index: number) => {
    const value = figures.values[index];
    return value === null ? "no figure" : `${amount(value)} ${unit}`;
  };
  return (
    <div className="mt-2 grid gap-1">
      <h3 className="text-[12px] font-medium leading-4 text-text-secondary">{`Open interest in ${unit}`}</h3>
      <LineChart
        values={figures.values}
        marks={marks}
        height={COINS_HEIGHT}
        scale="fit"
        formatValue={(value) => formatUsdAxis(value).replace("$", "")}
        label={`Open interest in ${unit}, hourly, over ${windowWords}`}
        describe={(index) => `${hourText(figures.times[index])}, ${reading(index)}`}
        tip={(index) => (
          <>
            <TipTitle>{hourText(figures.times[index])}</TipTitle>
            <TipLine>
              <TipFigure label="Open interest" value={reading(index)} />
            </TipLine>
          </>
        )}
      />
    </div>
  );
}
