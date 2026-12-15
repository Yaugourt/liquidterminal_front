"use client";

import { useMeasuredHeight } from "@/components/socle/charts/useMeasuredHeight";
import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { LineChart } from "@/components/socle/charts/LineChart";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatPoints, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PositioningHours } from "@/services/perps";
import { hourText } from "../../shared/labels";
import { EVEN_BOOK, historyMarks, windowWords, type HistoryFigures, type HistoryMetric } from "../model";

/** A value of a history as its measure writes it: a long share in percent, or the net notional in dollars. */
export const metricText = (metric: HistoryMetric, value: number | null) => (metric === "share" ? formatPct(value, { decimals: 1, fallback: "" }) : formatUsdFigure(value, { signed: true }));

/** The change over the window: points of share, or dollars of net exposure. */
const changeText = (metric: HistoryMetric, change: number | null) => (change === null ? "" : metric === "share" ? `${formatPoints(change * 100, { signed: true })} pts` : formatUsdFigure(change, { signed: true }));

/** The key figures over the window: the last hour, the change, the highest and the lowest hour, and who came and went. */
export function HistoryFiguresRow({ figures, hours }: { figures: HistoryFigures; hours: PositioningHours }) {
  const share = figures.metric === "share";
  return (
    <Figures>
      <Figure label="Now" value={metricText(figures.metric, figures.last?.value ?? null)} sub={figures.last ? hourText(figures.last.time) : ""} />
      <Figure size="sm" label="Change" value={changeText(figures.metric, figures.change)} sub={windowWords(hours)} />
      <Figure size="sm" label="Highest" value={metricText(figures.metric, figures.highest?.value ?? null)} sub={figures.highest ? hourText(figures.highest.time) : ""} />
      <Figure size="sm" label="Lowest" value={metricText(figures.metric, figures.lowest?.value ?? null)} sub={figures.lowest ? hourText(figures.lowest.time) : ""} />
      {share && figures.hoursAboveHalf !== null && <Figure size="sm" label="Hours over 50%" value={`${formatCount(figures.hoursAboveHalf)} of ${formatCount(figures.present)}`} sub="long share" />}
      {figures.moves && <Figure size="sm" label="Cohort moves" value={`${formatCount(figures.moves.entered)} in, ${formatCount(figures.moves.left)} out`} sub={`over ${formatCount(figures.moves.hours)} hours`} />}
    </Figures>
  );
}

/** The value of the vertical scale: a share is drawn in points over an even book, so the axis adds the 50 back. */
const axisText = (metric: HistoryMetric, value: number) => {
  if (metric === "net") return formatUsdAxis(value);
  const share = value + EVEN_BOOK;
  return `${Number.isInteger(share) ? share : share.toFixed(1)}%`;
};

/**
 * The line of a history: hourly values with holes left as holes. The long share is drawn around the even book
 * (the dotted line, when the line crosses it); the net exposure around zero. The scale is fitted to the window and
 * the legend of the panel says so. `subject` is what the line is about, in the words of the accessible name.
 */
/** The chart's height when it does not fill its panel, and its floor when it does. */
const CHART_HEIGHT = 220;

/**
 * The history line. With `fill`, it takes the free height of its panel (never under 220 px), so a panel set beside a
 * taller one has no empty band under its chart: the chart sits in a box that grows with the panel, and reads its height.
 */
export function HistoryChart({ figures, hours, subject, fill = false }: { figures: HistoryFigures; hours: PositioningHours; subject: string; fill?: boolean }) {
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

function HistoryLine({ figures, hours, subject, height }: { figures: HistoryFigures; hours: PositioningHours; subject: string; height: number }) {
  const marks = useMemo(() => historyMarks(figures.times, hours).map((mark) => ({ index: mark.index, label: mark.clock ? formatUtcClock(mark.time) : formatUtcDay(mark.time) })), [figures.times, hours]);
  const net = figures.metric === "net";
  return (
    <LineChart
      values={figures.values}
      marks={marks}
      height={height}
      scale="fit"
      formatValue={(value) => axisText(figures.metric, value)}
      label={`${net ? "Net exposure" : "Long share"} of ${subject}, hourly, over ${windowWords(hours)}`}
      describe={(index) => {
        const value = net ? figures.nets[index] : figures.shares[index];
        return `${hourText(figures.times[index])}, ${value === null ? "no figure" : metricText(figures.metric, value)}`;
      }}
      tip={(index) => {
        const share = figures.shares[index];
        const size = figures.cohortSize[index];
        const entered = figures.entered[index];
        const left = figures.left[index];
        return (
          <>
            <TipTitle>{hourText(figures.times[index])}</TipTitle>
            {share === null ? (
              <TipLine>
                <TipFigure label="Long share" value="no figure this hour" />
              </TipLine>
            ) : (
              <>
                <TipLine>
                  <TipFigure label="Long share" value={metricText("share", share)} />
                  <TipFigure label="Net" value={formatUsdFigure(figures.nets[index], { signed: true })} />
                </TipLine>
                <TipLine>
                  <TipFigure label="Long" value={formatUsdFigure(figures.longs[index])} />
                  <TipFigure label="Short" value={formatUsdFigure(figures.shorts[index])} />
                </TipLine>
                {(size !== null || entered !== null || left !== null) && (
                  <TipLine>
                    {size !== null && <TipFigure label="Wallets" value={formatCount(size)} />}
                    {entered !== null && <TipFigure label="In" value={formatCount(entered)} />}
                    {left !== null && <TipFigure label="Out" value={formatCount(left)} />}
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
