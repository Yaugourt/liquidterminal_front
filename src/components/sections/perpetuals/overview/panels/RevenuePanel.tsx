"use client";

import { useMemo } from "react";
import { DayBars, type DaySlot } from "@/components/socle/charts/DayBars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipTitle } from "@/components/socle/RowTip";
import type { SourceId } from "@/components/socle/sources";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOverview, RevenueBlock, RevenueDay } from "@/services/perps";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hypedexer", "liquidterminal"];
const pick = (overview: PerpsOverview) => overview.revenue;
/** Empty only when neither the 24-hour figure nor a single day was read: a missing history never hides the 24 hours. */
const isEmpty = (data: RevenueBlock) => !Number.isFinite(data.fees24hUsd) && data.daily.length === 0;

const DAY_MS = 86_400_000;

/**
 * The 30 UTC days from `coverage.from` to `coverage.to`, a day with no reading as an empty slot (never
 * a zero): the chart hatches it.
 */
export function daySlots(block: RevenueBlock): { slots: DaySlot[]; byDay: ReadonlyMap<string, RevenueDay> } {
  const byDay = new Map(block.daily.map((day) => [day.day, day]));
  const slots: DaySlot[] = [];
  const start = Date.parse(`${block.coverage.from}T00:00:00Z`);
  const end = Date.parse(`${block.coverage.to}T00:00:00Z`);
  for (let t = start; t <= end; t += DAY_MS) {
    const day = new Date(t).toISOString().slice(0, 10);
    slots.push({ day, value: byDay.get(day)?.fees ?? null });
  }
  return { slots, byDay };
}

/**
 * "Fees paid", the Hyperliquid fees of the last 24 hours (a rolling window) and of each of the last 30 UTC
 * days (a day window), from our own hourly samples. These are fees paid, not revenue to the protocol or to
 * holders: the title and the legend say what they are, the rolling and the daily figures are never mixed.
 */
/** A figure the source did not give is shown as a dash, never left blank and never written as zero. */
const ABSENT = "n/a";

export function RevenuePanel({ read }: { read: OverviewRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.revenue.data ?? null;
  const days = useMemo(() => (block ? daySlots(block) : null), [block]);

  return (
    <Panel
      id="perps-fees"
      title="Fees paid"
      suffix="Hyperliquid"
      capture={{
        filename: "hyperliquid-fees",
        claim: block ? `Hyperliquid collected ${formatUsdFigure(block.fees24hUsd)} in fees over the last 24 hours.` : undefined,
      }}
      figures={
        block && (
          <Figures>
            <Figure label="Last 24 hours" value={formatUsdFigure(block.fees24hUsd)} sub="rolling window" />
            <Figure label="Perps" value={formatUsdFigure(block.perpUsd, { fallback: ABSENT })} size="sm" />
            <Figure label="Spot" value={formatUsdFigure(block.spotUsd, { fallback: ABSENT })} size="sm" />
            <Figure label="HIP-3" value={formatUsdFigure(block.hip3Usd, { fallback: ABSENT })} size="sm" />
            <Figure label="Last 7 days" value={formatPct(block.vsPrev7d, { signed: true, decimals: 1 })} sub="vs the 7 before" size="sm" tone={block.vsPrev7d === null ? "neutral" : block.vsPrev7d > 0 ? "up" : block.vsPrev7d < 0 ? "down" : "neutral"} />
          </Figures>
        )
      }
      legend={block && block.daily.length > 0 ? <Legend items={[{ label: "Bars: fees of each UTC day" }, ...(block.coverage.missing.length > 0 ? [{ label: "Hatched: no reading" }] : [])]} /> : undefined}
      skeleton="block"
      reserveHeight={200}
      {...state}
    >
      {block && block.daily.length === 0 && (
        <p className="text-[13px] text-text-secondary">No UTC day stored yet: the daily bars appear once a full day of readings is kept.</p>
      )}
      {block && days && block.daily.length > 0 && (
        <ChartFill height={200}>
          {(height) => (
            <DayBars
              label="Hyperliquid fees paid by UTC day over the last 30 days"
              slots={days.slots}
              height={height}
              tip={(slot) => {
                const day = days.byDay.get(slot.day);
                return (
                  <>
                    <TipTitle>{formatUtcDay(slot.day)}</TipTitle>
                    {day ? (
                      <>
                        <TipFigure label="Fees" value={formatUsdFigure(day.fees)} />
                        <br />
                        <TipFigure label="Perps" value={formatUsdFigure(day.perp)} /> <TipFigure label="Spot" value={formatUsdFigure(day.spot)} />
                        {day.hip3 !== null && (
                          <>
                            {" "}
                            <TipFigure label="HIP-3" value={formatUsdFigure(day.hip3)} />
                          </>
                        )}
                      </>
                    ) : (
                      <span className="text-text-secondary">No reading</span>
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
