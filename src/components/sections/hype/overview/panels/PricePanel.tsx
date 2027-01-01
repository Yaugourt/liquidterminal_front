"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { Fig, Figs, ReadNotes, sectionDoor, Val } from "../../shared/bits";
import { changeText, dayText, dayYearText, priceText } from "../../shared/format";
import { Key, type InkId } from "../../shared/ink";
import { LinesChart } from "../../shared/LinesChart";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { COINS, priceRange, type CoinId, type PriceRangeKey } from "../model";

const RANGES: ReadonlyArray<{ value: PriceRangeKey; label: string }> = [
  { value: "30d", label: "30d" },
  { value: "90d", label: "90d" },
  { value: "52w", label: "52w" },
  { value: "all", label: "All" },
];
export const COIN_INK: Record<CoinId, InkId> = { hype: "white", btc: "amber", eth: "blue", sol: "violet" };

export function PricePanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const [mode, setMode] = useState<"price" | "against">("price");
  const [range, setRange] = useState<PriceRangeKey>("90d");
  const data = block?.data;
  const view = data ? priceRange(data, range) : null;
  const against = mode === "against";
  const highShown = data && view ? view.days.includes(data.highestClose.day) || (view.high ?? 0) > data.highestClose.usd * 0.7 : false;
  return (
    <Panel
      id="hype-price"
      title="How has the price of HYPE moved?"
      suffix="daily close, UTC"
      {...state}
      controlWraps
      control={
        <div className="flex flex-wrap gap-2">
          <PanelSegment label="Measure" options={[{ value: "price", label: "Price" }, { value: "against", label: "Against BTC, ETH, SOL" }]} value={mode} onChange={setMode} />
          <PanelSegment label="Range" options={RANGES} value={range} onChange={setRange} />
        </div>
      }
      capture={{ filename: "hype-price" }}
      figures={
        data && view ? (
          <Figs>
            {against ? (
              COINS.map((coin, i) => <Fig key={coin.id} lead={i === 0} label={coin.label} value={<Val text={changeText(view.change[coin.id])} reason="No close on the first or last day" />} sub={`since ${dayYearText(view.days[0])}`} />)
            ) : (
              <>
                <Fig lead label="Last close" value={priceText(data.lastCloseUsd)} sub={`${dayText(data.lastFullDay)}, last full day`} />
                <Fig label="Highest close" value={priceText(data.highestClose.usd)} sub={dayYearText(data.highestClose.day)} />
                <Fig label="From the highest close" value={changeText(data.fromHighestClose)} sub="last close" />
              </>
            )}
          </Figs>
        ) : null
      }
      legend={
        <>
          {against ? COINS.map((coin) => <Key key={coin.id} ink={COIN_INK[coin.id]}>{coin.label}</Key>) : <Key>HYPE/USDC spot</Key>}
          {!against && <Key>The scale does not start at zero</Key>}
          {data && <Key>{against && view ? `Change since the close of ${dayYearText(view.days[0])}` : `Ends ${dayText(data.lastFullDay)}: a day in progress is not drawn`}</Key>}
          <ReadNotes block={block} />
        </>
      }
      door={sectionDoor("spot")}
      skeleton="block"
      reserveHeight={260}
    >
      {data && view && (
        <RowFill height={260}>
          {(height) => (
            <LinesChart
              days={view.days}
              height={height}
              label={against ? "Change of HYPE, BTC, ETH and SOL since the start of the range" : "Daily close of HYPE in dollars"}
              axisText={against ? (v) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%` : (v) => `$${v}`}
              level={!against && highShown ? { value: data.highestClose.usd, text: `Highest close ${priceText(data.highestClose.usd)}` } : undefined}
              series={against ? COINS.map((coin) => ({ id: coin.id, ink: COIN_INK[coin.id], values: view.rebased[coin.id] })) : [{ id: "hype", ink: "white", values: view.closes.hype }]}
              tip={(i) => (
                <>
                  <TipTitle>{dayYearText(view.days[i])}</TipTitle>
                  {(against ? COINS : COINS.slice(0, 1)).map((coin) => (
                    <TipLine key={coin.id}>
                      <TipFigure label={coin.label} value={(against ? changeText(view.rebased[coin.id][i]) : priceText(view.closes[coin.id][i])) || "no close"} />
                    </TipLine>
                  ))}
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
