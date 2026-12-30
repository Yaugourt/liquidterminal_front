"use client";

import { DotKey, DotRows, type DotLane } from "@/components/socle/charts/DotRows";
import { niceTicks } from "@/components/socle/charts/useMeasuredWidth";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { OrderCostRow } from "../charts-model";
import { costText, sizeText } from "../format";

const WORD = "not filled";
const sideText = (bp: number | null) => (bp === null ? WORD : costText(bp));

/**
 * What an order of each size costs against the mid, selling and buying, on one scale from zero. An order the levels read do
 * not fill has no dot and says so: it is never a zero.
 */
export function OrderCostChart({ rows, withSymbol }: { rows: readonly OrderCostRow[]; withSymbol: boolean }) {
  const phone = useIsPhone();
  const name = (row: OrderCostRow) => `${withSymbol ? `${row.symbol} ` : ""}${sizeText(row.orderUsd)}`;
  const most = Math.max(1, ...rows.flatMap((row) => [row.sell ?? 0, row.buy ?? 0]));
  const ticks = niceTicks(0, most, 4);
  const high = ticks[ticks.length - 1] >= most ? ticks[ticks.length - 1] : ticks[ticks.length - 1] + (ticks[1] - ticks[0]);
  const lanes: DotLane[] = rows.map((row, index) => ({
    id: row.id,
    label: name(row),
    points: [
      ...(row.sell === null ? [] : [{ id: "sell", value: row.sell, tone: "accent" as const, radius: 5 }]),
      ...(row.buy === null ? [] : [{ id: "buy", value: row.buy, tone: "quiet" as const, radius: 5 }]),
    ],
    mark: null,
    value: row.sell === null && row.buy === null ? WORD : `${sideText(row.sell)} / ${sideText(row.buy)}`,
    starts: index === 0 || rows[index - 1].symbol !== row.symbol,
  }));
  const words = (lane: DotLane, id: string) => {
    const row = rows.find((one) => one.id === lane.id);
    return row ? `${id === "sell" ? "Selling" : "Buying"} ${name(row)}: ${costText(id === "sell" ? row.sell : row.buy)} bp` : "";
  };
  return (
    <div className="min-w-0">
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-4 text-text-secondary">
        <DotKey tone="accent">Selling</DotKey>
        <DotKey tone="quiet">Buying</DotKey>
        <span>bp against the mid. Not filled: the levels read hold less than the order</span>
      </div>
      <DotRows
        lanes={lanes}
        domain={[0, high]}
        formatTick={(value) => `${value}`}
        labelWidth={withSymbol ? (phone ? 84 : 96) : 48}
        valueWidth={phone ? 112 : 150}
        valueHead="Sell / buy, bp"
        laneHeight={30}
        label="Cost of an order against the mid, by size, selling and buying"
        describe={(lane, point) => words(lane, point.id)}
        tip={(lane, point) => (
          <>
            <TipTitle>{lane.label}</TipTitle>
            <TipLine>
              <TipFigure label={point.id === "sell" ? "Selling costs" : "Buying costs"} value={`${costText(point.value)} bp`} />
            </TipLine>
          </>
        )}
      />
    </div>
  );
}
