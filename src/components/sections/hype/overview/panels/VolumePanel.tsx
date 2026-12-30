"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { formatCompactAxis } from "../../shared/axis";
import { BarChart } from "../../shared/BarChart";
import { Fig, Figs, ReadNotes, sectionDoor } from "../../shared/bits";
import { dayText, dayYearText, hypeText, monthYearText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { medianOf } from "../../shared/stats";
import { priceDays } from "../trends";

const HEIGHT = 250;
type Range = "30d" | "90d" | "52w";
const DAYS: Record<Range, number> = { "30d": 30, "90d": 90, "52w": 364 };

/** How much HYPE changes hands on its main spot pair, day by day. */
export function VolumePanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const [range, setRange] = useState<Range>("90d");
  const data = block?.data;
  const days = data ? priceDays(data).slice(-DAYS[range]) : [];
  const known = days.flatMap((row) => (row.volumeHype === null ? [] : [{ ...row, volumeHype: row.volumeHype }]));
  const median = medianOf(known.map((row) => row.volumeHype));
  const most = known.reduce<(typeof known)[number] | null>((top, row) => (top === null || row.volumeHype > top.volumeHype ? row : top), null);
  const last = known.at(-1);
  return (
    <Panel
      id="hype-volume"
      title="How much HYPE trades on spot in a day?"
      suffix="HYPE/USDC"
      {...state}
      status={data && known.length === 0 ? "empty" : state.status}
      emptyLabel="The volume of the days was not read"
      controlWraps
      control={<PanelSegment label="Range" options={[{ value: "30d", label: "30d" }, { value: "90d", label: "90d" }, { value: "52w", label: "52w" }]} value={range} onChange={setRange} />}
      capture={{ filename: "hype-spot-volume" }}
      figures={
        median !== null && most && last ? (
          <Figs>
            <Fig lead label="Median day, HYPE" value={hypeText(median)} />
            <Fig label="Most in a day" value={hypeText(most.volumeHype)} sub={dayYearText(most.day)} />
            <Fig label="Last full day" value={hypeText(last.volumeHype)} sub={dayText(last.day)} />
          </Figs>
        ) : null
      }
      legend={
        <>
          <Key ink="blue">HYPE traded, per UTC day</Key>
          {days.length > known.length && <Key ink="dim" fill="gap">{`${plural(days.length - known.length, "day")} not read`}</Key>}
          <Key>This pair only: perps and the other HYPE pairs are not in it</Key>
          <ReadNotes block={block} />
        </>
      }
      door={sectionDoor("spot")}
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {known.length > 0 && (
        <RowFill height={HEIGHT}>
          {(height) => (
            <BarChart
              height={height}
              slots={days.map((row) => ({ key: row.day, mark: range === "52w" ? monthYearText(row.day) : dayText(row.day), gap: row.volumeHype === null, stacks: [[{ value: row.volumeHype ?? 0, ink: "blue" }]] }))}
              label="HYPE traded on HYPE/USDC spot per UTC day"
              axisText={formatCompactAxis}
              totalText={hypeText}
              tip={(i) => (
                <>
                  <TipTitle>{dayYearText(days[i].day)}</TipTitle>
                  <TipLine><TipFigure label="Traded, HYPE" value={hypeText(days[i].volumeHype) || "not read"} /></TipLine>
                  {days[i].volumeHype !== null && days[i].closeUsd !== null && <TipLine><TipFigure label="At the close of the day" value={usdText((days[i].volumeHype as number) * (days[i].closeUsd as number))} /></TipLine>}
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
