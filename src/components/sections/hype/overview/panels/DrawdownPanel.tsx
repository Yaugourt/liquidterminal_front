"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { changeText, dayYearText, plural, priceText, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import { LinesChart } from "../../shared/LinesChart";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { Twin, useTwinPart } from "../../shared/Twin";
import { FALL_COLUMNS } from "../columns";
import { drawdown } from "../trends";

const HEIGHT = 240;

/** How far each close sits under the highest one until then; in Tables, the falls of 20 % and more one by one. */
export function DrawdownPanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const part = useTwinPart("chart");
  const data = block?.data;
  const view = useMemo(() => (data ? drawdown(data) : null), [data]);
  return (
    <Panel
      id="hype-drawdown"
      title={part === "chart" ? "How far is HYPE under its peak?" : "Falls of 20% and more"}
      suffix="daily close, UTC"
      {...state}
      status={data && !view ? "empty" : state.status}
      emptyLabel="Too few closes"
      capture={{ filename: "hype-under-its-peak" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="Now, under the highest close" value={changeText(view.now)} />
            <Fig label="Deepest" value={changeText(view.deepest.depth)} sub={dayYearText(view.deepest.day)} />
            <Fig label="Within 5% of the peak" value={shareText(view.near.days / view.near.of)} sub={`of ${plural(view.near.of, "day")}`} />
          </Figs>
        )
      }
      legend={
        <>
          <Key>{part === "chart" ? "0% is a new highest close; under it, the distance to the highest close so far" : "From a highest close to the lowest one after it, until HYPE closes at the peak again"}</Key>
          <ReadNotes block={block} />
        </>
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {view && (
        <Twin
          part={part}
          chart={
            <RowFill height={HEIGHT}>
              {(height) => (
                <LinesChart
                  days={view.days}
                  height={height}
                  cap={0}
                  series={[{ id: "under", ink: "white", values: view.under }]}
                  label="Distance of each daily close of HYPE to the highest close until then"
                  axisText={(v) => `${Math.round(v * 100)}%`}
                  describe={(i) => `${dayYearText(view.days[i])}: ${view.under[i] === null ? "no close" : changeText(view.under[i])}`}
                  tip={(i) => (
                    <>
                      <TipTitle>{dayYearText(view.days[i])}</TipTitle>
                      <TipLine><TipFigure label="Under the peak so far" value={view.under[i] === null ? "no close" : view.under[i] === 0 ? "new peak" : changeText(view.under[i])} /></TipLine>
                      <TipLine><TipFigure label="Close" value={priceText(data?.closes.hype[i]) || "no close"} /></TipLine>
                    </>
                  )}
                />
              )}
            </RowFill>
          }
          table={<FoldTable caption="Falls of HYPE of 20% and more, close to close" columns={FALL_COLUMNS} rows={[...view.falls].reverse()} rowId={(row) => row.peakDay} rowHeight={38} />}
        />
      )}
    </Panel>
  );
}
