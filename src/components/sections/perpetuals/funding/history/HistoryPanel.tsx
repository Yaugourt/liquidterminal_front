"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { LineChart } from "@/components/socle/charts/LineChart";
import { formatCount, formatFunding, formatFundingYear, formatFundingYearPercent, formatPct, formatShare } from "@/lib/formatters/numberFormatting";
import { usePerpsFundingHistory, type FundingHistoryDays, type FundingHourlySeries, type PerpsFundingHistory } from "@/services/perps";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { useReadState } from "../../shared/read";
import { heatBasisWords, HISTORY_WINDOWS, historyFigures, historyMarks } from "../heat-model";
import { axisLabels, hourText } from "../heat-parts";
import { historyIsWarming } from "../model";
import { marketText } from "../../shared/labels";

/** The window a history opens on: the longest the Funding page already holds elsewhere is 14 days, the backend's own default is 30. */
const DEFAULT_DAYS: FundingHistoryDays = 30;
const SOURCES = ["liquidterminal", "hyperliquid"] as const;

const pick = (answer: PerpsFundingHistory) => answer.series;
// A series with no rate at all in the window (a market the hourly table has not reached) has nothing to draw.
const isEmpty = (data: FundingHourlySeries) => data.coverage.present === 0;

/** A tick of the vertical scale: whole percent, one decimal when the scale is narrow. */
const tickText = (value: number) => (value === 0 ? "0%" : formatPct(value, { from: "percent", signed: true, decimals: Math.abs(value) < 10 && !Number.isInteger(value) ? 1 : 0 }));

/** "1 gap of 3 hours" / "2 gaps, 5 hours": the holes the line shows, after the first rate. */
function gapWords(series: FundingHourlySeries): string | null {
  if (series.gaps.length === 0) return null;
  const hours = series.coverage.missingHours;
  return `${series.gaps.length === 1 ? "1 gap" : `${series.gaps.length} gaps`}, ${hours} ${hours === 1 ? "hour" : "hours"} missing`;
}

/**
 * One market's hourly funding history: the last rate, the average, the highest and the lowest hour, the share of
 * hours where longs paid, and the line itself with its holes left as holes. It reads the route for ONE market and
 * ONE window, and only while it is on screen: the hook lives here, so nothing is asked before a visitor opens a
 * history. The legend says what the hourly rates are made of and how many of the window's hours have one.
 */
export function HistoryPanel({ market }: { market: string }) {
  const [days, setDays] = useState<FundingHistoryDays>(DEFAULT_DAYS);
  const hook = usePerpsFundingHistory(market, days);
  // The hook keeps the previous answer while a new window loads: only an answer for this market and window counts.
  const matched = hook.data && hook.data.days === days && hook.data.market.toLowerCase() === market.toLowerCase() ? hook.data : null;
  const read = useReadState({ data: matched, isLoading: hook.isLoading, error: hook.error, isStale: hook.isStale, refetch: hook.refetch });
  const state = useBlockPanel(read, pick, { expected: SOURCES, isEmpty });
  const series = matched?.series.data ?? null;
  const warming = matched !== null && matched.series.status === "unavailable" && historyIsWarming(matched.series.reasons);
  const unknown = hook.error !== null && (hook.error as { status?: number }).status === 404;
  const figures = useMemo(() => (series ? historyFigures(series) : null), [series]);
  const marks = useMemo(() => (figures ? axisLabels(historyMarks(figures.times, days)) : []), [figures, days]);
  const words = heatBasisWords(figures?.basis ?? null);
  const windowWords = HISTORY_WINDOWS.find((window) => window.value === days)?.words ?? "";
  const gaps = series ? gapWords(series) : null;

  return (
    <Panel
      id="perps-funding-history"
      title="Hourly funding"
      suffix="annualized"
      capture={false}
      control={<PanelSegment label="Window" options={HISTORY_WINDOWS.map((window) => ({ value: String(window.value), label: window.label }))} value={String(days)} onChange={(value) => setDays(Number(value) as FundingHistoryDays)} />}
      emptyLabel={unknown ? "This market is not in the list" : warming ? "Building the history" : "No rate yet for this market"}
      figures={
        figures && (
          <Figures>
            <Figure label="Last hour" value={figures.last ? formatFundingYear(figures.last.rate) : ""} sub={figures.last ? hourText(figures.last.time) : ""} />
            <Figure size="sm" label="Average" value={formatFundingYear(figures.average)} sub={windowWords} />
            <Figure size="sm" label="Highest" value={formatFundingYear(figures.highest?.rate)} sub={figures.highest ? hourText(figures.highest.time) : ""} />
            <Figure size="sm" label="Lowest" value={formatFundingYear(figures.lowest?.rate)} sub={figures.lowest ? hourText(figures.lowest.time) : ""} />
            <Figure size="sm" label="Longs paid" value={formatShare(figures.longsPaid, figures.hours)} sub={`${formatCount(figures.longsPaid)} of ${formatCount(figures.hours)} hours`} />
          </Figures>
        )
      }
      legend={
        figures && (
          <Legend>
            {words && <span>{words}</span>}
            <span>
              {formatCount(series?.coverage.present ?? 0)} of {formatCount(figures.windowHours)} hours
            </span>
            {gaps && <span>{gaps}</span>}
            <span>Dotted: zero</span>
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={300}
      {...state}
      status={unknown && state.status === "error" ? "empty" : warming ? "empty" : state.status}
    >
      {figures && (
        <LineChart
          values={figures.percents}
          marks={marks}
          height={220}
          formatValue={tickText}
          label={`Hourly funding of ${marketText(market)} over ${windowWords}, annualized`}
          describe={(index) => {
            const rate = figures.percents[index];
            return `${hourText(figures.times[index])}, ${rate === null ? "no rate" : `${formatFundingYearPercent(rate)} a year, ${figures.paid[index] ? "paid" : "sampled"}`}`;
          }}
          tip={(index) => {
            const percent = figures.percents[index];
            return (
              <>
                <TipTitle>{hourText(figures.times[index])}</TipTitle>
                {percent === null ? (
                  <TipLine>
                    <TipFigure label="Rate" value="none this hour" />
                  </TipLine>
                ) : (
                  <TipLine>
                    <TipFigure label="Per year" value={formatFundingYearPercent(percent)} />
                    <TipFigure label="Hourly" value={formatFunding(series?.rates[index])} />
                    <TipFigure label="Rate" value={figures.paid[index] ? "paid" : "sampled"} />
                  </TipLine>
                )}
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
