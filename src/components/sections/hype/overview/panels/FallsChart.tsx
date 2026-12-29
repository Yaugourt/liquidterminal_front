"use client";

import { useMemo } from "react";
import { niceTicks } from "@/components/socle/charts/useMeasuredWidth";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { DotChart, type DotRule } from "../../shared/DotChart";
import { changeText, dayYearText } from "../../shared/format";
import type { InkId } from "../../shared/ink";
import { fellMore, type BtcFalls, type DayPair } from "../model";
import { COIN_INK } from "./PricePanel";

/** On a day BTC fell, the colour of the coin that lost more. */
const inkOf = (pair: DayPair): InkId => (pair.btc >= 0 ? "dim" : COIN_INK[fellMore(pair) ? "hype" : "btc"]);
const percent = (value: number) => `${value > 0 ? "+" : ""}${Number((value * 100).toFixed(1))}%`;

/** One dot per day: how much BTC moved across, how much HYPE moved up. On the dashed line both moved the same. */
export function FallsChart({ view, height }: { view: BtcFalls; height: number }) {
  const { pairs, scale } = view;
  const drawn = useMemo(() => {
    const axis = (end: number, count: number) => ({ from: -end, to: end, ticks: niceTicks(-end, end, count).map((at) => ({ at, text: percent(at) })) });
    const same = Math.min(scale.btc, scale.hype);
    const rules: DotRule[] = [
      { id: "btc-flat", from: [0, -scale.hype], to: [0, scale.hype], look: "zero" },
      { id: "hype-flat", from: [-scale.btc, 0], to: [scale.btc, 0], look: "zero" },
      { id: "same", from: [-same, -same], to: [same, same], look: "reference", text: "Same change" },
    ];
    // The days that answer the question are drawn last, over the others.
    const rank = (pair: DayPair) => Number(pair.btc < 0) + Number(fellMore(pair));
    const order = [...pairs].sort((a, b) => rank(a) - rank(b));
    return { order, rules, dots: order.map((pair) => ({ id: pair.day, x: pair.btc, y: pair.hype, ink: inkOf(pair) })), x: { ...axis(scale.btc, 6), name: "BTC, change in the day" }, y: { ...axis(scale.hype, 5), name: "HYPE, change in the day" } };
  }, [pairs, scale]);
  const { order, ...chart } = drawn;
  return (
    <DotChart
      {...chart}
      height={height}
      label={`Daily change of HYPE against the daily change of BTC, ${pairs.length} days from ${dayYearText(pairs[0].day)} to ${dayYearText(pairs[pairs.length - 1].day)}. Left and right move from the largest fall of BTC to its largest rise.`}
      describe={(i) => `${dayYearText(order[i].day)}: BTC ${changeText(order[i].btc)}, HYPE ${changeText(order[i].hype)}`}
      tip={(i) => (
        <>
          <TipTitle>{dayYearText(order[i].day)}</TipTitle>
          <TipLine><TipFigure label="BTC" value={changeText(order[i].btc)} /></TipLine>
          <TipLine><TipFigure label="HYPE" value={changeText(order[i].hype)} /></TipLine>
        </>
      )}
    />
  );
}
