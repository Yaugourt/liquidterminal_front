"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { BarChart } from "../../shared/BarChart";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { countText, dayYearText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { dayRanges, type DayRanges } from "../trends";

const HEIGHT = 230;
const percent = (value: number) => String(Math.round(value * 100));
const classText = ({ from, to }: DayRanges["classes"][number]) => (to === null ? `${percent(from)}+` : `${percent(from)}-${percent(to)}`);

/** How wide is a usual day? The days of the last year, by how far the highest price sat over the lowest. */
export function RangesPanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const data = block?.data;
  const view = useMemo(() => (data ? dayRanges(data) : null), [data]);
  return (
    <Panel
      id="hype-day-ranges"
      title="How far does HYPE move in a day?"
      {...state}
      status={data && !view ? "empty" : state.status}
      emptyLabel="The highest and lowest prices of the days were not read"
      capture={{ filename: "hype-day-ranges" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="Median day" value={shareText(view.median)} sub={`of ${plural(view.days, "day")}`} />
            <Fig label="10% or more" value={plural(view.over10, "day")} sub={shareText(view.over10 / view.days)} />
            <Fig label="Widest day" value={shareText(view.widest.range)} sub={dayYearText(view.widest.day)} />
          </Figs>
        )
      }
      legend={
        <>
          <Key>Across: highest over lowest price of the UTC day, in percent. Up: number of days</Key>
          <ReadNotes block={block} />
        </>
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {view && (
        <RowFill height={HEIGHT}>
          {(height) => (
            <BarChart
              height={height}
              slots={view.classes.map((row) => ({ key: String(row.from), mark: classText(row), stacks: [[{ value: row.days, ink: "blue" }]] }))}
              label="Number of days by the distance between the lowest and the highest price of HYPE"
              axisText={countText}
              totalText={countText}
              top={Math.max(...view.classes.map((row) => row.days)) * 1.08}
              tip={(i) => (
                <>
                  <TipTitle>{`${classText(view.classes[i])}% between the lowest and the highest price`}</TipTitle>
                  <TipLine><TipFigure label="Days" value={`${countText(view.classes[i].days)}, ${shareText(view.classes[i].days / view.days)}`} /></TipLine>
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
