"use client";

import { useMemo } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { FeesDays, TradersDays } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayKey, daySlots, type DaysRead } from "../../shared/days";
import { countText, usdText } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { DAYS_DRAWN, DAYS_FIRST_ROWS, DAYS_HEIGHT, feesPerTrader, type FeesDay } from "../model";

const pick = (answer: TradersDays) => answer.fees;
const EXPECTED = ["liquidterminal", "hypedexer"] as const;
const isEmpty = (data: FeesDays) => data.rows.length === 0;

const COLUMNS: DataTableColumn<FeesDay>[] = [
  { id: "day", header: "Day (UTC)", width: "minmax(72px,1fr)", cell: (row) => formatUtcDay(row.day), sortValue: (row) => row.day },
  { id: "fees", header: "Fees paid", width: "minmax(72px,1fr)", numeric: true, cell: (row) => usdText(row.fees), sortValue: (row) => row.fees },
  { id: "count", header: "Addresses", width: "minmax(72px,1fr)", numeric: true, cell: (row) => countText(row.count), sortValue: (row) => row.count },
  { id: "each", header: "An address", width: "minmax(80px,1fr)", numeric: true, cell: (row) => usdText(row.each), sortValue: (row) => row.each },
];

/**
 * How much an active address pays a day: the fees of each closed UTC day over the addresses that traded in it, both
 * sampled in the same hour. An average, and the panel says what lifts it: most addresses pay far less than a few large ones.
 */
export function FeesPerTraderPanel({ read }: { read: DaysRead }) {
  const form = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const fees = read.data?.fees.data?.rows;
  const active = read.data?.active.data?.rows;
  const rows = useMemo(() => feesPerTrader(fees ?? [], active ?? []), [fees, active]);
  const slots = useMemo(() => daySlots(rows).slice(-DAYS_DRAWN), [rows]);
  const newest = useMemo(() => [...rows].reverse(), [rows]);
  const last = rows[rows.length - 1];
  const drawn = slots.flatMap(({ row }) => (row ? [row] : []));
  const [together, addresses] = [drawn.reduce((sum, row) => sum + row.fees, 0), drawn.reduce((sum, row) => sum + row.count, 0)];

  return (
    <Panel
      id="traders-fees-per-trader"
      title={form === "chart" ? "What does a trader pay a day in fees?" : "Fees per active trader"}
      suffix="per UTC day"
      capture={{ filename: "traders-fees-per-trader" }}
      figures={
        last && (
          <Figures>
            <Figure label={`An address, ${formatUtcDay(last.day)}`} value={usdText(last.each)} sub="on average" />
            <Figure label={`Fees paid, ${formatUtcDay(last.day)}`} size="sm" value={usdText(last.fees)} sub={`by ${countText(last.count)} addresses`} />
            {drawn.length > 1 && <Figure label={`An address a day, ${drawn.length} days`} size="sm" value={usdText(together / addresses)} sub="all fees over all counts" />}
          </Figures>
        )
      }
      legend={<Legend items={[...(form === "chart" ? [{ label: "Fees over addresses that traded", tone: "hip3" as const }] : []), { label: "Spot and perpetuals" }, { label: "An average: a few large accounts lift it" }]} />}
      door={{ label: "Activity", href: "/traders/activity" }}
      emptyLabel="No whole day of fees is stored yet"
      skeletonSize={DAYS_FIRST_ROWS}
      reserveHeight={DAYS_HEIGHT}
      {...state}
    >
      {rows.length > 0 && (
        <Twin
          form={form}
          chart={
            <ChartFill height={DAYS_HEIGHT}>
              {(height) => (
                <Bars
                  height={height}
                  bars={slots.map(({ day, row }) => ({ key: dayKey(day), value: row?.each ?? null }))}
                  label={`Fees paid per active address in each UTC day, last ${slots.length} days`}
                  axisText={usdText}
                  from="end"
                  slotText={(index) => formatUtcDay(slots[index].day)}
                  tip={(index) => {
                    const { day, row } = slots[index];
                    return (
                      <>
                        <TipTitle>{formatUtcDay(day)}</TipTitle>
                        {row ? (
                          <TipLine>
                            <TipFigure label="An address" value={usdText(row.each)} />
                            <TipFigure label="Fees" value={usdText(row.fees)} />
                            <TipFigure label="Addresses" value={countText(row.count)} />
                          </TipLine>
                        ) : (
                          <TipLine>No sample for this day</TipLine>
                        )}
                      </>
                    );
                  }}
                />
              )}
            </ChartFill>
          }
          table={<DataTable caption="Fees paid per active address in each UTC day" columns={COLUMNS} rows={newest} rowId={(row) => dayKey(row.day)} rowHeight={32} pageSize={DAYS_FIRST_ROWS} />}
        />
      )}
    </Panel>
  );
}
