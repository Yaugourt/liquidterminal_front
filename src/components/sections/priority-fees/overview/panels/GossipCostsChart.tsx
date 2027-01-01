"use client";

import { useMemo } from "react";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { DotChart, type DotRule } from "../../../hype/shared/DotChart";
import type { InkId } from "../../../hype/shared/ink";
import { hypeText, type GossipPrices } from "../model";
import { logTicks } from "./MovesChart";

/** A colour per slot, by its number. */
const SLOT_INK: readonly InkId[] = ["blue", "violet", "amber", "white"];
export const slotInk = (slot: number): InkId => SLOT_INK[slot % SLOT_INK.length];

const MINUTE = 60_000;
const STEPS = [5, 10, 15, 30, 60, 120, 180, 240].map((minutes) => minutes * MINUTE);
/** Round UTC times between two ends, eight or fewer. */
function clockTicks(from: number, to: number) {
  const step = STEPS.find((ms) => (to - from) / ms <= 8) ?? STEPS[STEPS.length - 1];
  const ticks: { at: number; text: string }[] = [];
  for (let at = Math.ceil(from / step) * step; at <= to; at += step) ticks.push({ at, text: formatUtcClock(at) });
  return ticks;
}

/** One dot per auction with a known price, one colour per slot, at the time it started. The scale is logarithmic: a slot costs ten times another. */
export function GossipCostsChart({ view, height }: { view: GossipPrices; height: number }) {
  const { rows, floor } = view;
  const drawn = useMemo(() => {
    const marks = logTicks([floor, ...rows.map((row) => row.price)]);
    // Room for the name of the floor under its line.
    const y = { from: floor * 0.72, to: marks[marks.length - 1], log: true, ticks: marks.filter((at) => at >= floor).map((at) => ({ at, text: String(at) })), name: "HYPE" };
    const pad = Math.max((view.to - view.from) * 0.01, MINUTE);
    const x = { from: view.from - pad, to: view.to + pad, ticks: clockTicks(view.from, view.to), name: "Start of the auction, UTC" };
    const rules: DotRule[] = [{ id: "floor", from: [x.from, floor], to: [x.to, floor], look: "reference", text: `Floor ${floor} HYPE`, under: true }];
    return { x, y, rules, dots: rows.map((row) => ({ id: `${row.slot}-${row.start}`, x: row.start, y: row.price, ink: slotInk(row.slot) })) };
  }, [view, rows, floor]);
  const when = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)} UTC`;
  return (
    <div data-chart="pf-gossip-prices">
      <DotChart
        {...drawn}
        height={height}
        radius={rows.length > 200 ? 3 : 4}
        label={`Price of each gossip auction started ${when(view.from)} to ${when(view.to)}, in HYPE, by slot. Left and right move through the auctions.`}
        describe={(i) => `Slot ${rows[i].slot}, ${when(rows[i].start)}: ${hypeText(rows[i].price)} HYPE`}
        tip={(i) => (
          <>
            <TipTitle>{`Slot ${rows[i].slot}, ${when(rows[i].start)}`}</TipTitle>
            <TipLine><TipFigure label="Price" value={`${hypeText(rows[i].price)} HYPE`} /></TipLine>
            <TipLine>{rows[i].stored ? "Stored by the data source" : "A tenth of the start of the next auction"}</TipLine>
          </>
        )}
      />
    </div>
  );
}
