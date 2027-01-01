"use client";

import { useMemo } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelFailure, PanelSkeleton } from "@/components/socle/PanelStates";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { LiquidatedDay, LiquidatedDays, TradersDays, TradersLiquidated, TradersOverview } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayKey, daySlots, type DaysRead } from "../../shared/days";
import { countText, shortCountText, stampText, usdText } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { DAYS_DRAWN, DAYS_FIRST_ROWS, DAYS_HEIGHT, liquidatedStandsOn, noLiquidationDays } from "../model";
import type { TradersRead } from "../read";

const pickNow = (answer: TradersOverview) => answer.liquidated;
const pickDays = (answer: TradersDays) => answer.liquidated;
const EXPECTED = ["liquidterminal"] as const;
const nowEmpty = (data: TradersLiquidated) => data.events === 0;
const daysEmpty = (data: LiquidatedDays) => data.rows.length === 0;

const COLUMNS: DataTableColumn<LiquidatedDay>[] = [
  { id: "day", header: "Day (UTC)", width: "minmax(72px,1fr)", cell: (row) => formatUtcDay(row.day), sortValue: (row) => row.day },
  { id: "wallets", header: "Wallets", width: "minmax(64px,1fr)", numeric: true, cell: (row) => countText(row.wallets), sortValue: (row) => row.wallets },
  { id: "events", header: "Events", width: "minmax(64px,1fr)", numeric: true, cell: (row) => countText(row.events), sortValue: (row) => row.events },
  { id: "usd", header: "Liquidated", width: "minmax(80px,1fr)", numeric: true, cell: (row) => usdText(row.usd), sortValue: (row) => row.usd },
  { id: "each", header: "A wallet, on average", width: "minmax(128px,1fr)", numeric: true, cell: (row) => (row.wallets > 0 ? usdText(row.usd / row.wallets) : <NoData reason="No wallet was liquidated that day" />) },
];

/**
 * How many wallets are liquidated each day, from our own table: the last 24 hours in figures (events, one address in one
 * transaction, and the wallets behind them are two counts, named apart), then the closed UTC days as bars. In Tables,
 * the days one by one. A day whose hours are not all stored has no bar: a hatched slot, never a small one.
 *
 * The foot gives the read of the 24 hour figures; the legend dates the days under them.
 */
export function LiquidatedPanel({ read, days }: { read: TradersRead; days: DaysRead }) {
  const form = useTwin("chart");
  const nowState = useBlockPanel(read, pickNow, { expected: EXPECTED, isEmpty: nowEmpty });
  const daysState = useBlockPanel(days, pickDays, { expected: EXPECTED, isEmpty: daysEmpty });
  const now = read.data?.liquidated.data ?? null;
  const history = days.data?.liquidated.data ?? null;
  const rows = history?.rows;
  const slots = useMemo(() => daySlots(rows ?? []).slice(-DAYS_DRAWN), [rows]);
  const newest = useMemo(() => [...(rows ?? [])].reverse(), [rows]);
  const kept = history?.rows.length ?? 0;
  // The panel stands on whichever of the two reads came back: neither hides the other.
  const own = liquidatedStandsOn(now !== null, kept, read.data !== null) === "figures" ? nowState : daysState;
  const both = now !== null && kept > 0;
  const state = both ? { ...own, source: [...new Set([...nowState.source, ...daysState.source])] } : own;
  const missing = kept > 0 ? null : noLiquidationDays(days.data, days.hasError && !days.isLoading);
  const short = now && shortCountText(now);
  const daysRead = both && daysState.readAt !== null ? `Days read ${stampText(daysState.readAt)}${daysState.status === "stale" ? ", out of date" : ""}` : null;

  return (
    <Panel
      id="traders-liquidated"
      title={form === "chart" ? "How many wallets are liquidated each day?" : "Liquidated wallets"}
      suffix="per UTC day"
      capture={{ filename: "traders-liquidated", claim: now ? `${short ? "At least " : ""}${countText(now.wallets)} wallets were liquidated on Hyperliquid in ${now.hours} hours, for ${usdText(now.notional)}.` : undefined }}
      figures={
        now && (
          <Figures>
            <Figure label={`Wallets liquidated, ${now.hours}h`} value={countText(now.wallets)} sub={`${countText(now.walletsRepeat)} more than once`} />
            <Figure label={`Events, ${now.hours}h`} size="sm" value={countText(now.events)} sub={`${countText(now.longs)} longs, ${countText(now.shorts)} shorts`} />
            <Figure label={`Liquidated, ${now.hours}h`} size="sm" value={usdText(now.notional)} sub={`largest event ${usdText(now.largest)}`} />
          </Figures>
        )
      }
      legend={<Legend items={[...(form === "chart" ? [{ label: "Wallets liquidated at least once that day", tone: "hip3" as const }] : []), { label: "Event: one address in one transaction" }, ...(short ? [{ label: short }] : []), ...(daysRead ? [{ label: daysRead }] : []), ...((history?.leftOut.length ?? 0) > 0 ? [{ label: `${countText(history?.leftOut.length)} ${history?.leftOut.length === 1 ? "day" : "days"} with hours missing, left out` }] : [])]} />}
      door={{ label: "Exposure", href: "/traders/exposure" }}
      emptyLabel="No liquidation in the window"
      skeletonSize={DAYS_FIRST_ROWS}
      reserveHeight={DAYS_HEIGHT}
      {...state}
    >
      {slots.length > 0 ? (
        <Twin
          form={form}
          chart={
            <ChartFill height={DAYS_HEIGHT}>
              {(height) => (
                <Bars
                  height={height}
                  bars={slots.map(({ day, row }) => ({ key: dayKey(day), value: row?.wallets ?? null }))}
                  label={`Wallets liquidated in each UTC day, last ${slots.length} days`}
                  axisText={countText}
                  whole
                  from="end"
                  slotText={(index) => formatUtcDay(slots[index].day)}
                  tip={(index) => {
                    const { day, row } = slots[index];
                    return (
                      <>
                        <TipTitle>{formatUtcDay(day)}</TipTitle>
                        {row ? (
                          <TipLine>
                            <TipFigure label="Wallets" value={countText(row.wallets)} />
                            <TipFigure label="Events" value={countText(row.events)} />
                            <TipFigure label="Liquidated" value={usdText(row.usd)} />
                          </TipLine>
                        ) : (
                          <TipLine>Not every hour of this day is stored</TipLine>
                        )}
                      </>
                    );
                  }}
                />
              )}
            </ChartFill>
          }
          table={<DataTable caption="Wallets liquidated in each UTC day" columns={COLUMNS} rows={newest} rowId={(row) => dayKey(row.day)} rowHeight={32} pageSize={DAYS_FIRST_ROWS} />}
        />
      ) : (
        now &&
        (missing === "loading" ? (
          <div className="relative" style={{ height: DAYS_HEIGHT }}>
            <PanelSkeleton kind="block" />
          </div>
        ) : missing === "unread" ? (
          <div className="flex flex-col py-6">
            <PanelFailure title="The days before could not be read" onRetry={days.refetch} />
          </div>
        ) : (
          <p className="py-6 text-[12px] leading-4 text-text-secondary">The days before are not collected yet: each closed day is counted once, when all its hours are stored.</p>
        ))
      )}
    </Panel>
  );
}
