"use client";

import { useMeasuredHeight } from "@/components/socle/charts/useMeasuredHeight";
import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { LineChart } from "@/components/socle/charts/LineChart";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatRatio, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiHistoryHours } from "@/services/perps";
import { changeCell } from "../../shared/cells";
import { hourText } from "../../shared/labels";
import { historyMarks, windowWords, type HistoryFigures, type HistoryMetric } from "../model";

/** A figure of a history as the metric writes it: dollars of open interest, or a multiple of it for the turnover. */
export const metricText = (metric: HistoryMetric, value: number | null) => (metric === "oi" ? formatUsdFigure(value) : formatRatio(value));

/** The key figures over the window: the last point, the change (open interest only), the average (turnover only), the highest and the lowest hour. */
export function HistoryFiguresRow({ figures, hours }: { figures: HistoryFigures; hours: OiHistoryHours }) {
  const oi = figures.metric === "oi";
  return (
    <Figures>
      <Figure label="Last point" value={metricText(figures.metric, figures.last?.value ?? null)} sub={figures.last ? hourText(figures.last.time) : ""} />
      {oi ? (
        <Figure size="sm" label="Change" value={figures.change === null ? "" : changeCell(figures.change)} sub={figures.change === null ? "" : windowWords(hours)} />
      ) : (
        <Figure size="sm" label="Average" value={formatRatio(figures.average)} sub={windowWords(hours)} />
      )}
      <Figure size="sm" label="Highest" value={metricText(figures.metric, figures.highest?.value ?? null)} sub={figures.highest ? hourText(figures.highest.time) : ""} />
      <Figure size="sm" label="Lowest" value={metricText(figures.metric, figures.lowest?.value ?? null)} sub={figures.lowest ? hourText(figures.lowest.time) : ""} />
    </Figures>
  );
}

/**
 * The line of a history: hourly values with holes left as holes. The scale is fitted to the window (open
 * interest never crosses zero) and the legend of the panel says so. `subject` is what the line is about, in the
 * words of the accessible name ("Open interest of 40 of 365 markets").
 */
/** The chart's height when it does not fill its panel, and its floor when it does. */
const CHART_HEIGHT = 220;

/**
 * The history line. With `fill`, it takes the free height of its panel (never under 220 px), so a panel set beside a
 * taller one has no empty band under its chart: the chart sits in a box that grows with the panel, and reads its height.
 */
export function HistoryChart({ figures, hours, subject, fill = false }: { figures: HistoryFigures; hours: OiHistoryHours; subject: string; fill?: boolean }) {
  const [box, boxHeight] = useMeasuredHeight<HTMLDivElement>();
  if (!fill) return <HistoryLine figures={figures} hours={hours} subject={subject} height={CHART_HEIGHT} />;
  return (
    <div ref={box} className="relative min-h-[220px] flex-1">
      <div className="absolute inset-x-0 top-0">
        <HistoryLine figures={figures} hours={hours} subject={subject} height={Math.max(CHART_HEIGHT, boxHeight)} />
      </div>
    </div>
  );
}

function HistoryLine({ figures, hours, subject, height }: { figures: HistoryFigures; hours: OiHistoryHours; subject: string; height: number }) {
  const marks = useMemo(() => historyMarks(figures.times, hours).map((mark) => ({ index: mark.index, label: mark.clock ? formatUtcClock(mark.time) : formatUtcDay(mark.time) })), [figures.times, hours]);
  const words = windowWords(hours);
  const turnover = figures.metric === "turnover";
  return (
    <LineChart
      values={figures.values}
      marks={marks}
      height={height}
      scale="fit"
      formatValue={(value) => (turnover ? formatRatio(value) : formatUsdAxis(value))}
      label={`${turnover ? "Volume over open interest" : "Open interest"} of ${subject}, hourly, over ${words}`}
      describe={(index) => `${hourText(figures.times[index])}, ${figures.values[index] === null ? "no figure" : metricText(figures.metric, figures.values[index])}`}
      tip={(index) => {
        const oiUsd = figures.oiUsd[index];
        const volumeUsd = figures.volumeUsd[index];
        const markets = figures.markets?.[index];
        return (
          <>
            <TipTitle>{hourText(figures.times[index])}</TipTitle>
            {oiUsd === null ? (
              <TipLine>
                <TipFigure label="Open interest" value="no figure this hour" />
              </TipLine>
            ) : (
              <>
                <TipLine>
                  <TipFigure label="Open interest" value={formatUsdFigure(oiUsd)} />
                  <TipFigure label="Volume 24h" value={formatUsdFigure(volumeUsd)} />
                  <TipFigure label="Volume / OI" value={formatRatio(figures.values[index] !== null && turnover ? figures.values[index] : volumeUsd !== null && oiUsd !== 0 ? volumeUsd / oiUsd : null)} />
                </TipLine>
                {markets != null && (
                  <TipLine>
                    <TipFigure label="Markets" value={formatCount(markets)} />
                  </TipLine>
                )}
              </>
            )}
          </>
        );
      }}
    />
  );
}
