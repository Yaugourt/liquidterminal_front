"use client";

import { useMemo } from "react";
import { niceTicks } from "@/components/socle/charts/useMeasuredWidth";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuybackPrices, HypeBlock } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { DotChart, type DotRule } from "../../shared/DotChart";
import { dayText, dayYearText, plural, priceText, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { onDayAxis } from "../model";
import { DAYS_NEEDED, placeInRange } from "../prices";

const HEIGHT = 260;

export function PaidInRangeChart({ data, height = HEIGHT }: { data: BuybackPrices; height?: number }) {
  const axis = useMemo(() => onDayAxis(data.days), [data]);
  const chart = useMemo(() => {
    const rows = axis.flatMap(({ row }, i) => (row ? [{ ...row, i }] : []));
    const [low, high] = [Math.min(...rows.map((row) => Math.min(row.lowUsd, row.averagePriceUsd))), Math.max(...rows.map((row) => Math.max(row.highUsd, row.averagePriceUsd)))];
    const pad = (high - low) * 0.05;
    return {
      dots: rows.map((row) => ({ id: row.day, x: row.i + 0.5, y: row.averagePriceUsd, ink: "violet" as const })),
      rules: rows.map((row): DotRule => ({ id: row.day, from: [row.i + 0.5, row.lowUsd], to: [row.i + 0.5, row.highUsd], look: "range" })),
      columns: axis.map(({ day }, i) => ({ id: day, x: i + 0.5 })),
      // Room at the right for the last mark, which would else be pushed over the one before.
      x: { from: 0, to: axis.length * 1.03, ticks: axis.map(({ day }, i) => ({ at: i + 0.5, text: dayText(day) })) },
      y: { from: low - pad, to: high + pad, ticks: niceTicks(low - pad, high + pad, 5).map((at) => ({ at, text: `$${at}` })) },
    };
  }, [axis]);
  return (
    <DotChart
      {...chart}
      height={height}
      radius={4}
      label={`Average price the fund paid each UTC day over the range of HYPE that day, ${dayText(axis[0].day)} to ${dayText(axis[axis.length - 1].day)}`}
      describe={(i) => {
        const { day, row } = axis[i];
        return `${dayYearText(day)}: ${row ? `paid ${priceText(row.averagePriceUsd)}, day from ${priceText(row.lowUsd)} to ${priceText(row.highUsd)}` : "not read"}`;
      }}
      tip={(i) => {
        const { day, row } = axis[i];
        return (
          <>
            <TipTitle>{dayYearText(day)}</TipTitle>
            {row === null ? <TipLine>Not read</TipLine> : (
              <>
                <TipLine><TipFigure label="Average price paid" value={priceText(row.averagePriceUsd)} /></TipLine>
                <TipLine><TipFigure label="Highest of the day" value={priceText(row.highUsd)} /></TipLine>
                <TipLine><TipFigure label="Lowest of the day" value={priceText(row.lowUsd)} /></TipLine>
              </>
            )}
          </>
        );
      }}
    />
  );
}

/** Does the fund get the low prices of a day or the high ones? The price it paid over the range of each day. */
export function PaidInRangePanel({ block, state }: { block: HypeBlock<BuybackPrices> | null; state: HypePanelProps }) {
  const data = block?.data;
  const enough = data != null && data.days.length >= DAYS_NEEDED;
  const under = data?.days.filter((row) => (placeInRange(row) ?? 1) < 0.5).length ?? 0;
  return (
    <Panel
      id="buybacks-paid-in-range"
      title="Does the fund buy low or high in the day?"
      {...state}
      status={data && !enough ? "empty" : state.status}
      emptyLabel={`Not collected yet, ${DAYS_NEEDED} days needed`}
      capture={{ filename: "hype-price-paid-in-the-day" }}
      figures={
        data && enough && data.meanPlaceInRange !== null ? (
          <Figs>
            <Fig lead label="Average place in the day" value={shareText(data.meanPlaceInRange)} sub="0% is the lowest price, 100% the highest" />
            <Fig label="Paid under the middle" value={`${under} of ${data.days.length}`} sub="days" />
          </Figs>
        ) : null
      }
      legend={
        data && (
          <>
            <Key ink="violet">Average price the fund paid</Key>
            <Key ink="dim">Lowest to highest price of the UTC day, HYPE/USDC</Key>
            <Key>The scale does not start at zero</Key>
            {data.daysLeftOut.length > 0 && <Key>{`${plural(data.daysLeftOut.length, "day")} without the prices of the day: left out`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {data && enough && <RowFill height={HEIGHT}>{(height) => <PaidInRangeChart data={data} height={height} />}</RowFill>}
    </Panel>
  );
}
