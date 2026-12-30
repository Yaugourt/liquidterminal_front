"use client";

import { DotKey } from "@/components/socle/charts/DotRows";
import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { formatCompactAxis } from "../../shared/axis";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { dayYearText, hypeText, plural } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { heldTop } from "../../shared/stats";
import { WeekdayRows } from "../../shared/WeekdayRows";
import { byWeekday } from "../../shared/weekdays";
import { priceDays } from "../trends";

/** When does HYPE trade the most? Each day of the last 26 weeks as a dot in the lane of its day of the week. */
export function WeekdaysPanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const data = block?.data;
  const lanes = data ? byWeekday(priceDays(data).flatMap((row) => (row.volumeHype === null ? [] : [{ day: row.day, value: row.volumeHype }]))) : null;
  const dots = lanes?.flatMap((lane) => lane.days) ?? [];
  const values = dots.map((row) => row.value);
  const held = heldTop(values, 40);
  const ranked = lanes ? [...lanes].sort((a, b) => b.median - a.median) : [];
  const [first, last] = [ranked[0], ranked[ranked.length - 1]];
  return (
    <Panel
      id="hype-volume-weekdays"
      title="On which day of the week does HYPE trade most?"
      {...state}
      status={data && !lanes ? "empty" : state.status}
      emptyLabel="Five weeks of volume are needed"
      capture={{ filename: "hype-volume-by-weekday" }}
      figures={
        first && last ? (
          <Figs>
            <Fig lead label={`${first.weekday}, HYPE`} value={hypeText(first.median)} sub="median, the highest" />
            <Fig label={`${last.weekday}, HYPE`} value={hypeText(last.median)} sub="median, the lowest" />
          </Figs>
        ) : null
      }
      legend={
        lanes && (
          <>
            <DotKey tone="accent">The day with the highest median</DotKey>
            <Key>{`One dot a UTC day, ${plural(values.length, "day")} from ${dayYearText(dots.map((row) => row.day).sort()[0])}; line: median`}</Key>
            {held && <Key>{`${plural(held.held, "day")} past the scale: open dots on the edge`}</Key>}
            <Key>Volume of HYPE/USDC spot</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={282}
    >
      {lanes && <WeekdayRows lanes={lanes} cap={held?.cap ?? Math.max(...values) * 1.04} text={hypeText} axisText={formatCompactAxis} what="HYPE traded" label="HYPE traded on spot by day of the week, one dot per UTC day, the median of each day as a line" laneHeight={30} />}
    </Panel>
  );
}
