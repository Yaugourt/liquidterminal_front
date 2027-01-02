"use client";

import { Panel } from "@/components/socle/Panel";
import { useViewRows } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { changeText, monthYearText, plural, priceText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { SignedBars } from "../../shared/SignedBars";
import { Twin, useTwinPart } from "../../shared/Twin";
import { MONTH_COLUMNS } from "../columns";
import { priceMonths, wholeMonths } from "../trends";

const HEIGHT = 240;
const monthText = (month: string) => monthYearText(`${month}-01`);

/** The change of each calendar month, close to close: bars in Charts, one row a month in Tables. */
export function MonthsPanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const part = useTwinPart("chart");
  const shown = useViewRows(12, 60);
  const data = block?.data;
  const months = data ? priceMonths(data) : [];
  const bars = months.filter((row) => row.change !== null);
  const whole = wholeMonths(months);
  const up = whole.filter((row) => row.change > 0).length;
  const best = whole.reduce<(typeof whole)[number] | null>((top, row) => (top === null || row.change > top.change ? row : top), null);
  const worst = whole.reduce<(typeof whole)[number] | null>((low, row) => (low === null || row.change < low.change ? row : low), null);
  const last = months.at(-1);
  const running = last !== undefined && last.days < last.of;
  return (
    <Panel
      id="hype-months"
      title={part === "chart" ? "In which months did HYPE gain?" : "Month by month"}
      suffix="calendar months, UTC"
      {...state}
      status={data && bars.length === 0 ? "empty" : state.status}
      emptyLabel="Two months of closes are needed"
      capture={{ filename: "hype-months" }}
      figures={
        best && worst ? (
          <Figs>
            <Fig lead label="Whole months up" value={`${up} of ${whole.length}`} />
            <Fig label="Best whole month" value={changeText(best.change)} sub={monthText(best.month)} />
            <Fig label="Worst whole month" value={changeText(worst.change)} sub={monthText(worst.month)} />
          </Figs>
        ) : null
      }
      legend={
        <>
          <Key>Last close of the month over the last one of the month before</Key>
          {running && last && <Key>{`${monthText(last.month)} is not over: ${plural(last.days, "day")} of ${last.of}, not counted above`}</Key>}
          <ReadNotes block={block} />
        </>
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {bars.length > 0 && (
        <Twin
          part={part}
          chart={
            <RowFill height={HEIGHT}>
              {(height) => (
                <SignedBars
                  height={height}
                  bars={bars.map((row) => ({ key: row.month, mark: monthText(row.month), value: row.change, running: row === last && running }))}
                  label="Change of the price of HYPE in each calendar month"
                  axisText={(v) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`}
                  valueText={(v) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}`}
                  tip={(i) => (
                    <>
                      <TipTitle>{monthText(bars[i].month)}</TipTitle>
                      <TipLine><TipFigure label="HYPE" value={changeText(bars[i].change)} /></TipLine>
                      <TipLine><TipFigure label="BTC" value={changeText(bars[i].btc) || "not read"} /></TipLine>
                      <TipLine><TipFigure label="Close" value={priceText(bars[i].closeUsd)} /></TipLine>
                    </>
                  )}
                />
              )}
            </RowFill>
          }
          table={<FoldTable caption="The price of HYPE by calendar month" columns={MONTH_COLUMNS} rows={[...months].reverse().slice(0, shown)} rowId={(row) => row.month} />}
        />
      )}
    </Panel>
  );
}
