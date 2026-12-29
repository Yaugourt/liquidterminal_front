"use client";

import { useCallback, useMemo } from "react";
import { HeatGrid, type HeatPaint } from "@/components/socle/charts/HeatGrid";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { LiquiditySeries } from "@/services/perps";
import { useIsPhone } from "../../shared/checkup/PhoneFold";
import { marketText } from "../../shared/labels";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { THIN_MIN_HOURS, thinHours, thinStrength, WEEKDAYS, type ThinHours } from "../charts-model";
import { bpText, historyIsWarming } from "../model";
import { settled } from "../useLiquidityPanel";
import type { HistoryRead } from "./HistoryPanel";

/** The grid's height: seven rows and the hours above them. */
const AXIS = 20;
const ROW = 34;
const HEIGHT = AXIS + ROW * WEEKDAYS.length;
const HOURS = [0, 6, 12, 18].map((hour) => ({ index: hour, label: `${String(hour).padStart(2, "0")}:00` }));

const pick = (answer: NonNullable<HistoryRead["data"]>) => settled(answer.series);
const tooFew = (series: LiquiditySeries) => thinHours(series).present < THIN_MIN_HOURS;

const slot = (day: number, hour: number) => `${WEEKDAYS[day]}, ${String(hour).padStart(2, "0")}:00 UTC`;
const shortSlot = (day: number, hour: number) => `${WEEKDAYS[day].slice(0, 3)} ${String(hour).padStart(2, "0")}:00 UTC`;
const samplesText = (count: number) => `${formatCount(count)} ${count === 1 ? "sample" : "samples"}`;

/** How many samples a cell holds: one figure, or the least and the most. */
function perCell(facts: ThinHours): string {
  if (!facts.samples) return "";
  const { least, most } = facts.samples;
  return least === most ? formatCount(least) : `${formatCount(least)} to ${formatCount(most)}`;
}

/**
 * When the chosen market's book is thin: the median spread of each weekday and hour, over the hourly samples of the
 * last 30 days. It follows the market of "Liquidity history" and reads the same route, on its longest window.
 */
export function ThinHoursPanel({ read, market }: { read: HistoryRead; market: string }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: ["liquidterminal"], isEmpty: tooFew });
  const block = read.data?.series ?? null;
  const series = block?.data ?? null;
  const facts = useMemo(() => (series ? thinHours(series) : null), [series]);
  // A block read in part is not "ok", so the floor is applied here too, whatever the block's own state.
  const short = series !== null && tooFew(series);
  const warming = block !== null && series === null && historyIsWarming(block.reasons);
  const first = series?.coverage.firstHourMs ?? null;
  const startsLate = series !== null && first !== null && first > series.times[0];

  const paint = useCallback(
    (day: number, hour: number): HeatPaint | null => {
      const spread = facts?.cells[day]?.[hour]?.spread;
      return facts && spread !== null && spread !== undefined ? { tone: "series", strength: thinStrength(spread, facts.low, facts.full) } : null;
    },
    [facts]
  );
  const cellText = (day: number, hour: number) => {
    const cell = facts?.cells[day]?.[hour];
    return cell && cell.spread !== null ? `${bpText(cell.spread)} bp, ${samplesText(cell.samples)}` : "no sample";
  };
  const habit = facts?.samples != null && facts.samples.typical >= 3;

  return (
    <Panel
      id="perps-lq-thin-hours"
      title="When the book is thin"
      suffix={`${marketText(market)}, spread by hour`}
      capture={{
        filename: "liquidity-thin-hours",
        claim: habit && !short && facts?.widest ? `${marketText(market)} had its widest median spread on ${slot(facts.widest.day, facts.widest.hour)}: ${bpText(facts.widest.spread)} bp.` : undefined,
      }}
      emptyLabel={warming ? "The history is being recorded" : `Needs ${formatCount(THIN_MIN_HOURS / 24)} days of hourly samples`}
      figures={
        facts &&
        !short && (
          <Figures>
            {facts.widest && <Figure label="Widest" value={`${bpText(facts.widest.spread)} bp`} sub={shortSlot(facts.widest.day, facts.widest.hour)} />}
            {facts.tightest && <Figure size="sm" label="Tightest" value={`${bpText(facts.tightest.spread)} bp`} sub={shortSlot(facts.tightest.day, facts.tightest.hour)} />}
            <Figure size="sm" label="Samples a cell" value={perCell(facts)} sub={`${formatCount(facts.present)} of ${formatCount(facts.hours)} hours`} />
          </Figures>
        )
      }
      legend={
        facts &&
        !short && (
          <>
            <span className="flex items-center gap-1.5">
              <i aria-hidden className="inline-block h-2.5 w-2.5 rounded-[2px] bg-series-2/20" />
              {bpText(facts.low)} bp
              <i aria-hidden className="ml-1.5 inline-block h-2.5 w-2.5 rounded-[2px] bg-series-2" />
              {bpText(facts.full)} bp or more
            </span>
            <span>Median spread of each cell, in basis points</span>
            <span>
              Last 30 days{startsLate && first !== null ? `, recorded since ${formatUtcDay(first)}` : ""}
            </span>
            {!habit && <span>Too few samples in a cell to call it a habit</span>}
            {facts.emptyCells > 0 && <span>{formatCount(facts.emptyCells)} cells without a sample</span>}
            <span>Weekdays and hours in UTC</span>
          </>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
      {...(warming || short ? { status: "empty" as const } : {})}
    >
      {facts && !short && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <HeatGrid
              rowCount={WEEKDAYS.length}
              columnCount={24}
              rowHeight={Math.max(ROW, Math.floor((height - AXIS) / WEEKDAYS.length))}
              axis={phone ? HOURS.filter((mark) => mark.index % 12 === 0) : HOURS}
              rowLabel={(day) => <span>{WEEKDAYS[day]}</span>}
              paint={paint}
              label={`Median spread of ${marketText(market)} by weekday and UTC hour`}
              describe={(day, hour) => `${slot(day, hour)}: ${cellText(day, hour)}`}
              tip={(day, hour) => (
                <>
                  <TipTitle>{slot(day, hour)}</TipTitle>
                  <TipFigure label="Median spread" value={cellText(day, hour)} />
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
