"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatPct } from "@/lib/formatters/numberFormatting";
import type { ActiveDays, TradersDays } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { SignedColumns } from "../../shared/charts/SignedColumns";
import { dayKey, daySlots, type DaysRead } from "../../shared/days";
import { countText, pctSignedText } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { asDayCounts, DAY_CHART_HEIGHT, judgedDays, WEEKDAYS, type JudgedDay } from "../model";

const pick = (answer: TradersDays) => answer.active;
const EXPECTED = ["liquidterminal", "hypedexer"] as const;
const isEmpty = (data: ActiveDays) => data.rows.length === 0;
/** Days drawn: a month of them, so that each bar is still a day the reader can name. */
const DRAWN = 30;
/** Rows the table opens on: the height of the weekday table beside it. */
const FIRST_ROWS = 7;

const dayText = (row: JudgedDay) => `${WEEKDAYS[row.weekday].slice(0, 3)} ${formatUtcDay(row.day)}`;
const signed = (value: number | null, reason: string) => (value === null ? <NoData reason={reason} /> : <span className={value >= 0.0005 ? "text-up" : value <= -0.0005 ? "text-down" : undefined}>{pctSignedText(value)}</span>);

const COLUMNS: DataTableColumn<JudgedDay>[] = [
  { id: "day", header: "Day (UTC)", width: "minmax(96px,1fr)", cell: dayText, sortValue: (row) => row.day },
  { id: "count", header: "Addresses", width: "minmax(72px,1fr)", numeric: true, cell: (row) => countText(row.value), sortValue: (row) => row.value },
  { id: "against", header: "On its weekday", width: "minmax(96px,1fr)", numeric: true, cell: (row) => signed(row.against, "Under three earlier days of this weekday"), sortValue: (row) => row.against },
  { id: "change", header: "On the day before", width: "minmax(112px,1fr)", numeric: true, cell: (row) => signed(row.onDayBefore, "The day before has no count"), sortValue: (row) => row.onDayBefore },
];

/**
 * Was yesterday a normal day: each closed day against the median of the SAME weekday before it (a Sunday is quieter than
 * a Friday, so the day before is a poor yardstick). A day with fewer than three such days before it is not judged. In
 * Tables, the days one by one with both comparisons.
 */
export function NormalDayPanel({ read }: { read: DaysRead }) {
  const form = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const rows = read.data?.active.data?.rows;
  const days = useMemo(() => judgedDays(asDayCounts(rows ?? [])), [rows]);
  const slots = useMemo(() => daySlots(days).slice(-DRAWN), [days]);
  const newest = useMemo(() => [...days].reverse(), [days]);
  const last = days[days.length - 1];
  const busy = slots.filter(({ row }) => (row?.against ?? 0) > 0).length;
  const judged = slots.filter(({ row }) => row?.against != null).length;

  return (
    <Panel
      id="traders-normal-day"
      title={form === "chart" ? "Was yesterday a normal day?" : "Traders day by day"}
      suffix={form === "chart" ? "against its own weekday" : "per UTC day"}
      capture={{ filename: "traders-normal-day" }}
      figures={
        last && (
          <Figures>
            <Figure
              label={`Last closed day, ${formatUtcDay(last.day)}`}
              value={last.against === null ? <NoData reason="Under three earlier days of this weekday" /> : pctSignedText(last.against)}
              sub={last.usual === null ? `${countText(last.value)} addresses` : `${countText(last.value)}, median of ${last.over} ${WEEKDAYS[last.weekday]}s ${countText(Math.round(last.usual))}`}
            />
            {judged > 0 && <Figure label="Days over their usual" size="sm" value={countText(busy)} sub={`of the last ${countText(judged)} judged`} />}
          </Figures>
        )
      }
      legend={<Legend items={[...(form === "chart" ? [{ label: "More than usual", tone: "up" as const }, { label: "Less", tone: "down" as const }] : []), { label: "Usual: median of the same weekday before that day" }]} />}
      emptyLabel="No whole day is counted yet"
      skeletonSize={7}
      reserveHeight={DAY_CHART_HEIGHT}
      {...state}
    >
      {days.length > 0 && (
        <Twin
          form={form}
          chart={
            <ChartFill height={DAY_CHART_HEIGHT}>
              {(height) => (
                <SignedColumns
                  height={height}
                  columns={slots.map(({ day, row }) => ({ key: dayKey(day), value: row?.against ?? null, tone: (row?.against ?? 0) >= 0 ? "up" : "down" }))}
                  label={`Addresses that traded each day against the median of the same weekday, last ${slots.length} days`}
                  axisText={(value) => (value === 0 ? "0%" : formatPct(value, { decimals: 0, signed: true, fallback: "" }))}
                  slotText={(index) => formatUtcDay(slots[index].day)}
                  from="end"
                  describe={(index) => `${formatUtcDay(slots[index].day)}: ${slots[index].row?.against == null ? "not judged" : pctSignedText(slots[index].row!.against)}`}
                  tip={(index) => {
                    const { day, row } = slots[index];
                    return (
                      <>
                        <TipTitle>{row ? dayText(row) : formatUtcDay(day)}</TipTitle>
                        {row ? (
                          <TipLine>
                            <TipFigure label="Addresses" value={countText(row.value)} />
                            {row.usual !== null && <TipFigure label={`Median of ${row.over} before`} value={countText(Math.round(row.usual))} />}
                            {row.against !== null && <TipFigure label="Against it" value={pctSignedText(row.against)} tone={row.against >= 0 ? "up" : "down"} />}
                          </TipLine>
                        ) : (
                          <TipLine>No count for this day</TipLine>
                        )}
                      </>
                    );
                  }}
                />
              )}
            </ChartFill>
          }
          table={<DataTable caption="Addresses that traded in each UTC day" columns={COLUMNS} rows={newest} rowId={(row) => dayKey(row.day)} rowHeight={32} pageSize={FIRST_ROWS} />}
        />
      )}
    </Panel>
  );
}
