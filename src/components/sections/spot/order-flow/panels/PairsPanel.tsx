"use client";

import { memo, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { Block, SpotOrderFlow } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { spotDoor } from "../../shared/doors";
import { VOLUME_FLOOR_USD } from "../../shared/figures";
import { FILL_ROWS } from "../../shared/fill-rows";
import { pairText, shareText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { AmountBar, ofVolumeCell, PairCell, priceReasonText } from "../cells";
import { busiestPair, largestOfVolume, ofVolumeText, type PairLine } from "../model";
import { useLiveOrders, type SpotFlowRead } from "../read";

const pick = (answer: SpotOrderFlow): Block<unknown> => answer.pairs;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const ROW_HEIGHT = 32;
const floorText = formatUsdAxis(VOLUME_FLOOR_USD);

/** What is left on one side of a pair: its bar and figure, or why there is none. */
function leftCell(line: PairLine, side: "B" | "A", max: number) {
  const value = side === "B" ? line.leftBuyUsd : line.leftSellUsd;
  const orders = side === "B" ? line.buys : line.sells;
  if (orders === 0) return <NoData reason={`No running ${side === "B" ? "buy" : "sell"} order on this pair`} />;
  if (value === null) return <NoData reason={priceReasonText(line.priceReason)} />;
  return <AmountBar value={value} max={max} side={side} />;
}

export function pairColumns(max: number): FitColumn<PairLine>[] {
  return [
    { id: "pair", header: "Pair", width: track(80, true), need: 80, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
    { id: "sell", header: "Sell left, est.", width: "minmax(108px,1.4fr)", need: 108, fold: 0, numeric: true, cell: (row) => leftCell(row, "A", max) },
    { id: "buy", header: "Buy left, est.", width: "minmax(108px,1.4fr)", need: 108, fold: 0, numeric: true, cell: (row) => leftCell(row, "B", max) },
    { id: "count", header: "Buy / sell", width: track(64), need: 64, fold: 2, numeric: true, cell: (row) => `${formatCount(row.buys)} / ${formatCount(row.sells)}` },
    { id: "volume", header: "Of 24h volume", width: track(92), need: 92, fold: 1, numeric: true, cell: ofVolumeCell },
  ];
}

/** The largest figure of the two sides: one scale for every bar. */
export const leftScale = (lines: readonly PairLine[]): number => Math.max(0, ...lines.flatMap((line) => [line.leftBuyUsd ?? 0, line.leftSellUsd ?? 0]));

/** The pairs with a running order: what is left to sell and to buy on each, on one scale, and the orders against the volume. */
export const PairsPanel = memo(function PairsPanel({ read }: { read: SpotFlowRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const { at, lines } = useLiveOrders(read);
  const note = read.data ? blockNote(read.data.pairs) : null;
  const max = leftScale(lines);
  const busiest = busiestPair(lines);
  const heaviest = largestOfVolume(lines);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const table = useMemo(() => fitColumns(pairColumns(max), boxWidth), [max, boxWidth]);
  const countShown = phone || table.some((column) => column.id === "count");
  const volumeShown = phone || table.some((column) => column.id === "volume");
  const claim = busiest ? `${pairText(busiest.pair)} held ${shareText(busiest.share)} of what was left to execute by spot TWAP orders (estimate).` : undefined;

  return (
    <Panel
      id="spot-flow-pairs"
      title="TWAP orders by pair"
      suffix="left to run, est."
      capture={{ filename: "spot-order-flow-pairs", claim }}
      figures={
        lines.length > 0 && (
          <Figures>
            <Figure label="Busiest pair" word value={busiest ? pairText(busiest.pair) : <NoData reason="No order is priced" />} sub={busiest ? `${shareText(busiest.share)} of what is left` : undefined} />
            <Figure
              label="Largest against volume"
              size="sm"
              word
              value={heaviest ? pairText(heaviest.pair) : <NoData reason={`No pair with a running order has a price and ${floorText} or more of 24h volume`} />}
              sub={heaviest ? `${ofVolumeText(heaviest.ofVolume)} of its 24h volume` : undefined}
            />
          </Figures>
        )
      }
      legend={
        lines.length > 0 && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: `One scale for sell and buy, from zero to ${volumeText(max)}` },
              { label: "Estimate: the size left by the time elapsed, at the price of the read" },
              // One line with the floor of the pair put forward: a line more would leave a void under the panel beside this one.
              { label: volumeShown ? `Of volume: ordered over 24h volume; largest skips thin pairs (<${floorText})` : `Largest against volume skips thin pairs (<${floorText} in 24h)` },
              ...(countShown && !phone ? [{ label: "Buy / sell: the orders of each side" }] : []),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      door={spotDoor("Markets")}
      skeletonSize={10}
      reserveHeight={420}
      {...state}
    >
      {lines.length === 0 ? (
        <p className="text-[13px] leading-5 text-text-secondary">No spot TWAP order is running</p>
      ) : phone ? (
        <div data-estimate-at={at ?? undefined}>
          <PhoneCards
            rows={lines}
            rowId={(row) => row.pair.coin}
            title="TWAP orders by pair"
            description="What is left to sell and to buy on each pair, estimated."
            card={(row) => (
              <PhoneCard
                head={
                  <>
                    <PairCell pair={row.pair} />
                    <span className="ml-auto text-[12px] text-text-secondary">{`${formatCount(row.buys)} buy, ${formatCount(row.sells)} sell`}</span>
                  </>
                }
                values={[
                  <CardValue key="s" label="Sell left, est." value={row.sells === 0 ? <NoData reason="No running sell order on this pair" /> : row.leftSellUsd === null ? <NoData reason={priceReasonText(row.priceReason)} /> : volumeText(row.leftSellUsd)} />,
                  <CardValue key="b" label="Buy left, est." value={row.buys === 0 ? <NoData reason="No running buy order on this pair" /> : row.leftBuyUsd === null ? <NoData reason={priceReasonText(row.priceReason)} /> : volumeText(row.leftBuyUsd)} />,
                  <CardValue key="v" label="Of 24h volume" value={ofVolumeCell(row)} />,
                ]}
              />
            )}
          />
        </div>
      ) : (
        <div ref={boxRef} className={FILL_ROWS} data-estimate-at={at ?? undefined}>
          <DataTable
            caption="What is left to sell and to buy on each pair with a running TWAP order, estimated"
            columns={table}
            rows={lines}
            rowId={(row) => row.pair.coin}
            rowHeight={ROW_HEIGHT}
            captureRows={10}
            rowTip={
              countShown && volumeShown
                ? undefined
                : (row) => (
                    <span className="block">
                      {`${pairText(row.pair)}: ${formatCount(row.buys)} buy, ${formatCount(row.sells)} sell`}
                      {row.ofVolume !== null ? `, ${ofVolumeText(row.ofVolume)} of 24h volume` : ""}
                    </span>
                  )
            }
          />
        </div>
      )}
    </Panel>
  );
});

/** What is left on a pair, both sides, for a summary line. */
export const pairsSummary = (lines: readonly PairLine[]): string => {
  const busiest = busiestPair(lines);
  return busiest ? `${pairText(busiest.pair)}: ${shareText(busiest.share)} of what is left` : lines.length > 0 ? `${formatCount(lines.length)} pairs` : "No order running";
};
