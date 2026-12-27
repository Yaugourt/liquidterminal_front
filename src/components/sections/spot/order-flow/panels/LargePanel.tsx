"use client";

import { memo, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, SpotFlowLarge, SpotFlowLargeClass, SpotFlowLargeTrade, SpotOrderFlow } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressLink } from "../../shared/cells";
import { isUsdc, pairText, priceText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { listeningItems, sideCell } from "../../shared/trade-cells";
import { PairCell } from "../cells";
import { coverageWords, largeClass, secondStamp, SIDE_WORDS } from "../model";
import type { SpotFlowRead } from "../read";

const pick = (answer: SpotOrderFlow): Block<unknown> => answer.large;
const EXPECTED = ["hypedexer"] as const;
const PAGE = 10;

/** A size class as its button writes it: `$10K`. */
export const floorText = (usd: number): string => formatUsdFigure(usd);

/** A price in the quote token of its pair, named when it is not USDC. */
export const tradePrice = (trade: { px: number; pair: SpotFlowLargeTrade["pair"] }): string => (isUsdc(trade.pair.quote) ? priceText(trade.px) : `${priceText(trade.px)} ${trade.pair.quote.name}`);

const wallet = (address: string | null) => (address === null ? <NoData reason="This wallet is not given" /> : <AddressLink address={address} />);

export function largeColumns(): FitColumn<SpotFlowLargeTrade>[] {
  return [
    { id: "time", header: "Time, UTC", width: track(112), need: 112, fold: 0, cell: (row) => <span className="mono">{secondStamp(row.time)}</span> },
    { id: "pair", header: "Pair", width: track(88, true), need: 88, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
    { id: "side", header: "Taker side", width: track(68), need: 68, fold: 1, cell: sideCell },
    { id: "size", header: "Size, $", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => volumeText(row.valueUsd) },
    { id: "price", header: "Price", width: track(96), need: 96, fold: 2, numeric: true, cell: tradePrice },
    { id: "buyer", header: "Buyer", width: track(96), need: 96, fold: 4, captureHide: true, cell: (row) => wallet(row.buyer) },
    { id: "seller", header: "Seller", width: track(96), need: 96, fold: 3, captureHide: true, cell: (row) => wallet(row.seller) },
  ];
}

type ByPair = SpotFlowLargeClass["pairs"][number];

export function byPairColumns(): FitColumn<ByPair>[] {
  return [
    { id: "pair", header: "Pair", width: track(88, true), need: 88, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
    { id: "trades", header: "Trades", width: track(52), need: 52, fold: 1, numeric: true, cell: (row) => formatCount(row.trades) },
    { id: "volume", header: "Traded", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => volumeText(row.volumeUsd) },
    { id: "bought", header: "Taker bought", width: track(96), need: 96, fold: 2, numeric: true, cell: (row) => volumeText(row.takerBuyUsd) },
    { id: "sold", header: "Taker sold", width: track(84), need: 84, fold: 3, numeric: true, cell: (row) => volumeText(row.takerSellUsd) },
  ];
}

export const largeClaim = (data: SpotFlowLarge, entry: SpotFlowLargeClass): string =>
  `${formatCount(entry.trades)} spot ${entry.trades === 1 ? "trade" : "trades"} of ${floorText(entry.floorUsd)} or more ${coverageWords(data.coverage)}, ${volumeText(entry.volumeUsd)} in all.`;

/** The one line of a size class with no trade. */
export const noLargeText = (data: SpotFlowLarge, floorUsd: number): string => `No spot trade of ${floorText(floorUsd)} or more ${coverageWords(data.coverage)}`;

/**
 * The large trades of the last 24 hours, by size class (a class holds those above it): how many were seen, which side
 * took the liquidity, the newest of them and the pairs with the most. A count is of the trades SEEN, and says since when
 * when the listening does not reach the whole window.
 */
export const LargePanel = memo(function LargePanel({ read, floor, onFloor }: { read: SpotFlowRead; floor: number; onFloor: (floor: number) => void }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.large ?? null;
  const data = block?.data ?? null;
  const entry = data ? (largeClass(data.classes, floor) ?? data.classes[0] ?? null) : null;
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const trades = useMemo(() => fitColumns(largeColumns(), boxWidth), [boxWidth]);
  const pairs = useMemo(() => fitColumns(byPairColumns(), boxWidth), [boxWidth]);
  const note = block ? blockNote(block) : null;
  const options = useMemo(() => (data?.classes ?? []).map((item) => ({ value: String(item.floorUsd), label: floorText(item.floorUsd) })), [data]);
  const since = data ? coverageWords(data.coverage) : null;

  return (
    <Panel
      id="spot-flow-large"
      title="Large trades"
      suffix={entry ? `${floorText(entry.floorUsd)} and over, ${data?.coverage.complete ? "last 24 h" : since}` : "last 24 h"}
      control={entry && options.length > 1 ? <PanelSegment label="Size" options={options} value={String(entry.floorUsd)} onChange={(value) => onFloor(Number(value))} /> : undefined}
      controlWraps
      capture={data && entry && entry.trades > 0 ? { filename: "spot-large-trades", claim: largeClaim(data, entry) } : false}
      figures={
        data &&
        entry &&
        entry.trades > 0 && (
          <Figures>
            <Figure label="Trades seen" value={formatCount(entry.trades)} sub={since ?? undefined} />
            <Figure label="Traded" size="sm" value={volumeText(entry.volumeUsd)} sub="of the trades seen" />
            <Figure label="Taker buys" size="sm" value={formatCount(entry.takerBuy.trades)} sub={volumeText(entry.takerBuy.usd)} />
            <Figure label="Taker sells" size="sm" value={formatCount(entry.takerSell.trades)} sub={volumeText(entry.takerSell.usd)} />
            {entry.takerUnknown.trades > 0 && <Figure label="Side not known" size="sm" value={formatCount(entry.takerUnknown.trades)} sub={volumeText(entry.takerUnknown.usd)} />}
            {entry.largest && <Figure label="Largest" size="sm" value={volumeText(entry.largest.valueUsd)} sub={pairText(entry.largest.pair)} />}
          </Figures>
        )
      }
      legend={
        data && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: "Each fill counts alone: a market order filled by several makers is several trades" },
              ...(entry && entry.trades > 0 ? [{ label: "Taker: the side that took the liquidity" }] : []),
              ...listeningItems(data.coverage.listening, data.coverage.holes),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      skeletonSize={6}
      reserveHeight={200}
      {...state}
    >
      {data && entry && entry.trades === 0 && <p className="text-[13px] leading-5 text-text-secondary">{noLargeText(data, entry.floorUsd)}</p>}
      {data && entry && entry.trades > 0 && (
        <div ref={boxRef} className="flex min-w-0 flex-col gap-3">
          {phone ? (
            <PhoneCards
              rows={entry.newest}
              rowId={(row) => String(row.tid)}
              title={`Trades of ${floorText(entry.floorUsd)} or more`}
              description="The newest large trades seen."
              card={(row) => (
                <PhoneCard
                  head={
                    <>
                      <PairCell pair={row.pair} />
                      {row.side === null ? <NoData reason="The side of this trade is not given" /> : <span className={row.side === "B" ? "text-up" : "text-down"}>{SIDE_WORDS[row.side]}</span>}
                      <span className="mono ml-auto text-[12px] text-text-secondary">{`${secondStamp(row.time)} UTC`}</span>
                    </>
                  }
                  values={[<CardValue key="s" label="Size, $" value={volumeText(row.valueUsd)} />, <CardValue key="b" label="Buyer" value={wallet(row.buyer)} />, <CardValue key="x" label="Seller" value={wallet(row.seller)} />]}
                />
              )}
            />
          ) : (
            <DataTable caption={`The newest trades of ${floorText(entry.floorUsd)} or more`} columns={trades} rows={entry.newest} rowId={(row) => String(row.tid)} rowHeight={32} pageSize={PAGE} captureRows={8} />
          )}
          {entry.pairs.length > 1 && (
            <>
              <h3 className="mt-1 text-[13px] font-semibold leading-5">{`Pairs with the most traded, ${floorText(entry.floorUsd)} and over`}</h3>
              <DataTable caption={`The pairs with the most traded in trades of ${floorText(entry.floorUsd)} or more`} columns={pairs} rows={entry.pairs} rowId={(row) => row.pair.coin} rowHeight={30} />
            </>
          )}
        </div>
      )}
    </Panel>
  );
});
