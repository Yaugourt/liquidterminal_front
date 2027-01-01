"use client";

import { DotKey } from "@/components/socle/charts/DotRows";
import { Panel } from "@/components/socle/Panel";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { HypeBlock, RevenueDaily } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { dayYearText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { WeekdayRows } from "../../shared/WeekdayRows";
import { heldTop } from "../../shared/stats";
import { byWeekday } from "../../shared/weekdays";
import { incomeReadings, whyNoWeekdays } from "../trends";

/** Is a weekend quieter? Each day of the last 26 weeks as a dot in the lane of its day of the week. */
export function WeekdaysPanel({ block, state }: { block: HypeBlock<RevenueDaily> | null; state: HypePanelProps }) {
  const data = block?.data;
  const lanes = data ? byWeekday(incomeReadings(data).map((row) => ({ day: row.day, value: row.usd }))) : null;
  const values = lanes?.flatMap((lane) => lane.days.map((row) => row.value)) ?? [];
  const held = heldTop(values, 40);
  const ranked = lanes ? [...lanes].sort((a, b) => b.median - a.median) : [];
  const [first, last] = [ranked[0], ranked[ranked.length - 1]];
  const start = lanes ? lanes.flatMap((lane) => lane.days.map((row) => row.day)).sort()[0] : null;
  return (
    <Panel
      id="revenue-weekdays"
      title="Which day of the week earns the most?"
      suffix="UTC days"
      {...state}
      status={data && !lanes ? "empty" : state.status}
      emptyLabel={data && !lanes ? whyNoWeekdays(data) : undefined}
      capture={{ filename: "hype-income-by-weekday" }}
      figures={
        first && last ? (
          <Figs>
            <Fig lead label={first.weekday} value={usdText(first.median)} sub="median, the highest" />
            <Fig label={last.weekday} value={usdText(last.median)} sub="median, the lowest" />
          </Figs>
        ) : null
      }
      legend={
        lanes && (
          <>
            <DotKey tone="accent">The day with the highest median</DotKey>
            <Key>{`One dot a day, ${plural(values.length, "day")}${start ? ` from ${dayYearText(start)}` : ""}; line: median`}</Key>
            {held && <Key>{`${plural(held.held, "day")} past the scale: open dots on the edge`}</Key>}
            <Key>Without the reserve payments</Key>
            <ReadNotes block={block} income />
          </>
        )
      }
      skeleton="block"
      reserveHeight={282}
    >
      {lanes && <WeekdayRows lanes={lanes} cap={held?.cap ?? Math.max(...values) * 1.04} text={usdText} axisText={formatUsdAxis} what="Income" label="Income of the protocol by day of the week, one dot per UTC day, the median of each day as a line" />}
    </Panel>
  );
}
