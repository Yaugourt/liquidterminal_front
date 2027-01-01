"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuybackDays, BuybacksGlance, HypeBlock } from "@/services/hype";
import { Fig, Figs, ReadNotes, Val } from "../../shared/bits";
import { dayText, dayYearText, hypeText, priceText, usdText } from "../../shared/format";
import { FundBars, FundLegend } from "../../shared/fund";
import { Key } from "../../shared/ink";
import { LinesChart } from "../../shared/LinesChart";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { buybackSlots } from "../model";

type Measure = "usd" | "hype" | "price";

export function DaysPanel({ block, today, state }: { block: HypeBlock<BuybackDays> | null; today: BuybacksGlance["today"]; state: HypePanelProps }) {
  const [measure, setMeasure] = useState<Measure>("usd");
  const data = block?.data;
  const slots = data ? buybackSlots(data, today) : [];
  const w = data?.windows.find((window) => window.key === "all") ?? null;
  const none = "No full day was read";
  return (
    <Panel
      id="buybacks-days"
      title="How much does the fund buy a day?"
      suffix={data ? `${data.coverage.daysRead} of ${data.coverage.daysExpected} full days read` : undefined}
      {...state}
      controlWraps
      control={<PanelSegment label="Measure" options={[{ value: "usd", label: "Dollars" }, { value: "hype", label: "HYPE" }, { value: "price", label: "Price paid" }]} value={measure} onChange={setMeasure} />}
      capture={{ filename: "hype-buybacks-per-day" }}
      figures={
        w ? (
          <Figs>
            {measure === "price" ? (
              <>
                <Fig lead label="Average price paid" value={<Val text={priceText(w.averagePriceUsd)} reason={none} />} sub={`${dayText(w.from)} to ${dayText(w.to)}`} />
                <Fig label="Lowest day" value={<Val text={priceText(w.lowestPriceDay?.usd)} reason={none} />} sub={w.lowestPriceDay && dayText(w.lowestPriceDay.day)} />
                <Fig label="Highest day" value={<Val text={priceText(w.highestPriceDay?.usd)} reason={none} />} sub={w.highestPriceDay && dayText(w.highestPriceDay.day)} />
              </>
            ) : measure === "hype" ? (
              <>
                <Fig lead label="Average a day, HYPE" value={<Val text={hypeText(w.meanDayHype)} reason={none} />} sub={`${dayText(w.from)} to ${dayText(w.to)}`} />
                <Fig label="Median day" value={<Val text={hypeText(w.medianDayHype)} reason={none} />} sub="half the days are under" />
                <Fig label="Largest day" value={<Val text={hypeText(w.largestDay?.hype)} reason={none} />} sub={w.largestDay && dayText(w.largestDay.day)} />
              </>
            ) : (
              <>
                <Fig lead label="Average a day" value={<Val text={usdText(w.meanDayUsd)} reason={none} />} sub={w.largestDay && w.meanDayWithoutLargestUsd !== null ? `${usdText(w.meanDayWithoutLargestUsd)} without ${dayText(w.largestDay.day)}` : undefined} />
                <Fig label="Median day" value={<Val text={usdText(w.medianDayUsd)} reason={none} />} sub="half the days are under" />
                <Fig label="Largest day" value={<Val text={usdText(w.largestDay?.usd)} reason={none} />} sub={w.largestDay && dayText(w.largestDay.day)} />
              </>
            )}
          </Figs>
        ) : null
      }
      legend={<>{measure === "price" ? <><Key>Dollars spent over HYPE bought, per UTC day</Key><Key>The scale does not start at zero</Key></> : <FundLegend slots={slots} />}<ReadNotes block={block} /></>}
      skeleton="block"
      reserveHeight={240}
    >
      {data && (
        <RowFill height={240}>
          {(height) =>
            measure === "price" ? (
              <LinesChart
                days={slots.map((slot) => slot.day)}
                series={[{ id: "price", ink: "violet", values: slots.map((slot) => (slot.read && slot.read.hype > 0 ? slot.read.usd / slot.read.hype : null)) }]}
                label="Average price the fund paid per UTC day"
                axisText={(v) => `$${v}`}
                height={height}
                tip={(i) => {
                  const read = slots[i].read;
                  return (
                    <>
                      <TipTitle>{dayYearText(slots[i].day)}{slots[i].running ? ", in progress" : ""}</TipTitle>
                      <TipLine>{read && read.hype > 0 ? <TipFigure label="Average price" value={priceText(read.usd / read.hype)} /> : slots[i].reason ?? "No purchase"}</TipLine>
                    </>
                  );
                }}
              />
            ) : (
              <FundBars slots={slots} measure={measure} label={`Bought by the Assistance Fund per UTC day, in ${measure === "usd" ? "dollars" : "HYPE"}`} height={height} />
            )
          }
        </RowFill>
      )}
    </Panel>
  );
}
