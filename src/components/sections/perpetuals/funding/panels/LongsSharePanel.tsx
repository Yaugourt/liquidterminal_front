"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { LineChart } from "@/components/socle/charts/LineChart";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatShare } from "@/lib/formatters/numberFormatting";
import type { FundingHeatDays, FundingHeatGrid, PerpsFundingHeat } from "@/services/perps";
import { useIsPhone } from "../../shared/checkup/PhoneFold";
import { longsShare, SHARE_MIN_HOURS, type LongsHour } from "../charts-model";
import { dayMarks, heatBasisWords, heatFigures, HEAT_WINDOWS } from "../heat-model";
import { axisLabels, hourText } from "../heat-parts";
import { useHistoryPanel } from "../useFundingPanel";
import type { HeatRead } from "./HeatPanel";

const HEIGHT = 228;

const pick = (answer: PerpsFundingHeat) => answer.grid;
const tooFew = (grid: FundingHeatGrid) => longsShare(grid, 14).drawn < SHARE_MIN_HOURS;

/** The line is drawn around one half: a value of zero is 50%, the chart's own dotted line. */
const percentAt = (value: number) => `${Math.round((value + 0.5) * 100)}%`;
const shareText = (hour: LongsHour) => formatShare(hour.longs, hour.markets);
const sentence = (hour: LongsHour) =>
  hour.share === null ? `${hourText(hour.time)}: too few markets with a rate` : `${hourText(hour.time)}: longs pay on ${formatCount(hour.longs)} of ${formatCount(hour.markets)} markets, ${shareText(hour)}`;

/**
 * Whether the paying side turned across the board: hour by hour, the share of the largest markets where longs pay.
 * It is worked out from the grid the page already reads for "Hourly funding", so it covers the same markets.
 */
export function LongsSharePanel({ read }: { read: HeatRead }) {
  const state = useHistoryPanel(read, pick, { isEmpty: tooFew });
  // A phone plot is narrower than 14 days of hours: it opens on 7.
  const phone = useIsPhone();
  const [chosen, setDays] = useState<FundingHeatDays | null>(null);
  const days = chosen ?? (phone ? 7 : 14);
  const grid = read.data?.grid.data ?? null;
  const figures = useMemo(() => (grid ? longsShare(grid, days) : null), [grid, days]);
  const basis = useMemo(() => (grid ? heatBasisWords(heatFigures(grid, days).basis) : null), [grid, days]);
  const marks = useMemo(() => (figures ? axisLabels(dayMarks(figures.hours.map((hour) => hour.time))) : []), [figures]);
  // A block read in part is not "ok", so the floor is applied here too, whatever the block's own state.
  const short = grid !== null && tooFew(grid);
  // The days the read holds, which can be fewer than the window asked while the table is young.
  const span = `${formatCount(figures ? Math.round(figures.hours.length / 24) : days)} days`;

  return (
    <Panel
      id="perps-funding-longs-share"
      title="Markets where longs pay"
      suffix={span}
      control={<PanelSegment label="Window" options={HEAT_WINDOWS.map((window) => ({ value: String(window.value), label: window.label }))} value={String(days)} onChange={(value) => setDays(Number(value) as FundingHeatDays)} />}
      capture={{
        filename: "funding-markets-where-longs-pay",
        claim:
          figures && !short
            ? `Over ${span}, longs paid on more than half of the ${formatCount(figures.withData)} largest markets with a history in ${formatCount(figures.aboveHalf)} of ${formatCount(figures.drawn)} hours.`
            : undefined,
      }}
      emptyLabel={state.emptyLabel ?? "Not enough hours yet"}
      figures={
        !short &&
        figures?.last && (
          <Figures>
            <Figure label="Last hour" value={shareText(figures.last)} sub={`${formatCount(figures.last.longs)} of ${formatCount(figures.last.markets)} markets`} />
            <Figure size="sm" label="Average hour" value={figures.average === null ? "" : formatShare(figures.average, 1)} />
            <Figure size="sm" label="Above half" value={formatCount(figures.aboveHalf)} sub={`of ${formatCount(figures.drawn)} hours`} />
          </Figures>
        )
      }
      legend={
        figures &&
        !short && (
          <>
            <span>
              Only the {formatCount(figures.withData)} largest markets by open interest that have a history
            </span>
            <span>Dotted line: 50%</span>
            {basis && <span>{basis}</span>}
            <span>Hour in UTC</span>
            {figures.missing > 0 && <span>{formatCount(figures.missing)} hours left as a gap</span>}
          </>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
      status={short ? "empty" : state.status}
    >
      {figures && !short && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <LineChart
              values={figures.hours.map((hour) => (hour.share === null ? null : hour.share - 0.5))}
              marks={marks}
              formatValue={percentAt}
              height={height}
              gutter={40}
              label={`Share of the ${figures.withData} largest markets where longs pay, hour by hour over ${span}`}
              describe={(index) => sentence(figures.hours[index])}
              tip={(index) => {
                const hour = figures.hours[index];
                return (
                  <>
                    <TipTitle>{hourText(hour.time)}</TipTitle>
                    {hour.share === null ? (
                      <span>Too few markets with a rate</span>
                    ) : (
                      <>
                        <TipFigure label="Longs pay" value={shareText(hour)} />
                        <br />
                        <TipFigure label="Markets" value={`${formatCount(hour.longs)} of ${formatCount(hour.markets)}`} />
                      </>
                    )}
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
