"use client";

import { useMemo } from "react";
import { DotKey, TickKey } from "@/components/socle/charts/DotRows";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { ActiveDays, TradersDays } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import type { DaysRead } from "../../shared/days";
import { countText } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { asDayCounts, DAY_CHART_HEIGHT, missingDays, WEEKDAYS, weekdayHabits, type WeekdayHabit } from "../model";
import { WeekdayDots } from "./WeekdayDots";

const pick = (answer: TradersDays) => answer.active;
const EXPECTED = ["liquidterminal", "hypedexer"] as const;
const isEmpty = (data: ActiveDays) => data.rows.length === 0;
/** What the dot rows keep over and under their seven lanes, px. */
const AROUND = 44;

const values = (habit: WeekdayHabit) => habit.days.map((day) => day.value);
const COLUMNS: DataTableColumn<WeekdayHabit>[] = [
  { id: "weekday", header: "Weekday", width: "minmax(96px,1fr)", cell: (row) => WEEKDAYS[row.weekday], sortValue: (row) => row.weekday, firstDirection: "asc" },
  { id: "median", header: "Median", width: "minmax(64px,1fr)", numeric: true, cell: (row) => countText(Math.round(row.median)), sortValue: (row) => row.median },
  { id: "low", header: "Lowest", width: "minmax(64px,1fr)", numeric: true, cell: (row) => countText(Math.min(...values(row))), sortValue: (row) => Math.min(...values(row)) },
  { id: "high", header: "Highest", width: "minmax(64px,1fr)", numeric: true, cell: (row) => countText(Math.max(...values(row))), sortValue: (row) => Math.max(...values(row)) },
  { id: "days", header: "Days", width: "48px", numeric: true, cell: (row) => countText(row.days.length), sortValue: (row) => row.days.length },
];

/**
 * Which weekday is busy: one dot per closed UTC day in the lane of its weekday with the median, so a habit shows apart
 * from one exceptional day. In Tables, the same days as five figures a weekday.
 */
export function WeekdayPanel({ read }: { read: DaysRead }) {
  const form = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const rows = read.data?.active.data?.rows;
  const days = useMemo(() => asDayCounts(rows ?? []), [rows]);
  const habits = useMemo(() => weekdayHabits(days), [days]);
  const ranked = [...habits].sort((a, b) => b.median - a.median);
  const [first, last] = [ranked[0], ranked[ranked.length - 1]];
  const holes = missingDays(days);

  return (
    <Panel
      id="traders-weekday"
      title={form === "chart" ? "Which weekday is the busiest?" : "Traders by weekday"}
      suffix="per UTC day"
      capture={{ filename: "traders-by-weekday" }}
      figures={
        ranked.length > 1 && (
          <Figures>
            <Figure label="Busiest weekday" word value={WEEKDAYS[first.weekday]} sub={`median ${countText(Math.round(first.median))}`} />
            <Figure label="Quietest" size="sm" word value={WEEKDAYS[last.weekday]} sub={`median ${countText(Math.round(last.median))}`} />
          </Figures>
        )
      }
      legend={
        days.length > 0 && (
          <Legend items={[...(form === "chart" ? [{ label: "Scale fitted, not from zero" }] : []), { label: `${countText(days.length)} days since ${formatUtcDay(days[0].day)}${holes > 0 ? `, ${countText(holes)} missing` : ""}` }]}>
            {form === "chart" && (
              <>
                <DotKey tone="accent">Last 7 days</DotKey>
                <DotKey tone="quiet">Earlier</DotKey>
                <TickKey>Median</TickKey>
              </>
            )}
          </Legend>
        )
      }
      emptyLabel="No whole day is counted yet"
      skeletonSize={7}
      reserveHeight={DAY_CHART_HEIGHT}
      {...state}
    >
      {days.length > 0 && (
        <Twin
          form={form}
          chart={<ChartFill height={DAY_CHART_HEIGHT}>{(height) => <WeekdayDots days={days} laneHeight={Math.min(52, Math.max(28, Math.floor((height - AROUND) / Math.max(1, habits.length))))} />}</ChartFill>}
          table={<DataTable caption="Addresses that traded in a UTC day, by weekday" columns={COLUMNS} rows={habits} rowId={(row) => String(row.weekday)} rowHeight={32} />}
        />
      )}
    </Panel>
  );
}
