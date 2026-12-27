"use client";

import { memo, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { cn } from "@/lib/utils";
import type { Block, SpotFlowLatest, SpotOrderFlow } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressLink } from "../../shared/cells";
import { spotDoor } from "../../shared/doors";
import { sizeText } from "../../shared/figures";
import { pairText, volumeText } from "../../shared/labels";
import { ListFoot } from "../../shared/ListFoot";
import { blockNote } from "../../shared/reasons";
import { listeningItems, sideCell } from "../../shared/trade-cells";
import { PairCell } from "../cells";
import { latestRows, secondStamp, shortSpan, SIDE_WORDS, spanOf, type LatestRow, type SideFilter } from "../model";
import type { SpotFlowRead } from "../read";
import { tradePrice } from "./LargePanel";

const pick = (answer: SpotOrderFlow): Block<unknown> => answer.latest;
const EXPECTED = ["hypedexer"] as const;
const PAGE = 15;
const PHONE_PAGE = 10;

const SIDES: Array<{ value: SideFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "B", label: "Buys" },
  { value: "A", label: "Sells" },
];

export interface LatestSelection {
  /** A pair's coin, empty for every pair read. */
  pair: string;
  side: SideFilter;
  pages: number;
}

export const FIRST_LATEST: LatestSelection = { pair: "", side: "all", pages: 1 };

const wallet = (address: string | null) => (address === null ? <NoData reason="This wallet is not given" /> : <AddressLink address={address} />);
const sizeCell = (row: LatestRow) => `${sizeText(row.sz)} ${row.pair.base.name}`;
const valueCell = (row: LatestRow) => (row.valueUsd === null ? <NoData reason="The quote token has no price in dollars" /> : volumeText(row.valueUsd));

export function latestColumns(): FitColumn<LatestRow>[] {
  return [
    { id: "time", header: "Time, UTC", width: track(112), need: 112, fold: 0, cell: (row) => <span className="mono">{secondStamp(row.time)}</span> },
    { id: "pair", header: "Pair", width: track(88, true), need: 88, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
    { id: "side", header: "Taker side", width: track(68), need: 68, fold: 1, cell: sideCell },
    { id: "value", header: "Size, $", width: track(64), need: 64, fold: 0, numeric: true, cell: valueCell },
    { id: "size", header: "Size", width: track(104), need: 104, fold: 3, numeric: true, cell: sizeCell },
    { id: "price", header: "Price", width: track(96), need: 96, fold: 2, numeric: true, cell: tradePrice },
    { id: "buyer", header: "Buyer", width: track(96), need: 96, fold: 5, captureHide: true, cell: (row) => wallet(row.buyer) },
    { id: "seller", header: "Seller", width: track(96), need: 96, fold: 4, captureHide: true, cell: (row) => wallet(row.seller) },
  ];
}

/** How long the latest trades of a pair cover, in words for its chip. */
export function chipSpan(trades: ReadonlyArray<{ time: number }>): string {
  if (trades.length === 0) return "no trade";
  const span = spanOf(trades);
  return span === null ? "1 trade" : shortSpan(span);
}

function PairChips({ data, value, onChange }: { data: SpotFlowLatest; value: string; onChange: (coin: string) => void }) {
  const chip = (coin: string, label: string, sub: string | null) => (
    <button
      key={coin}
      type="button"
      aria-pressed={value === coin}
      onClick={() => onChange(coin)}
      className={cn("focus-ring inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-control border px-2.5 text-[12px] leading-4 max-[760px]:h-11", value === coin ? "border-border-strong bg-surface-3 font-medium text-text-primary" : "border-border-subtle text-text-secondary hover:text-text-primary")}
    >
      {label}
      {sub !== null && <span className="mono text-text-tertiary">{sub}</span>}
    </button>
  );
  return (
    <div role="group" aria-label="Pair" data-capture-hide className="mb-3 flex flex-wrap items-center gap-2">
      {chip("", "All pairs", null)}
      {data.pairs.map(({ pair, trades }) => chip(pair.coin, pairText(pair), chipSpan(trades)))}
    </div>
  );
}

/**
 * The latest trades of the pairs with the most volume: a few of each, so each pair covers its own span, from seconds to
 * hours. Samples: no total, no ratio and no "largest" is made of them.
 */
export const LatestPanel = memo(function LatestPanel({ read, selection, onSelect }: { read: SpotFlowRead; selection: LatestSelection; onSelect: (patch: Partial<LatestSelection>) => void }) {
  const phone = useIsPhone();
  const page = phone ? PHONE_PAGE : PAGE;
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.latest ?? null;
  const data = block?.data ?? null;
  const rows = useMemo(() => (data ? latestRows(data) : []), [data]);
  // A pair the answer no longer reads shows every pair again.
  const coin = data?.pairs.some((entry) => entry.pair.coin === selection.pair) ? selection.pair : "";
  const listed = useMemo(() => rows.filter((row) => (coin === "" || row.pair.coin === coin) && (selection.side === "all" || row.side === selection.side)), [rows, coin, selection.side]);
  const shown = listed.slice(0, selection.pages * page);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const table = useMemo(() => fitColumns(latestColumns(), boxWidth), [boxWidth]);
  const note = block ? blockNote(block) : null;
  const chosen = data?.pairs.find((entry) => entry.pair.coin === coin) ?? null;
  const none = chosen && chosen.trades.length === 0 ? `No trade of ${pairText(chosen.pair)} since ${formatReadTime(data!.since, "stamp")}` : rows.length === 0 && data ? `No trade since ${formatReadTime(data.since, "stamp")}` : `No ${selection.side === "all" ? "" : `${SIDE_WORDS[selection.side].toLowerCase()} `}trade among these`;

  return (
    <Panel
      id="spot-flow-latest"
      title="Latest trades"
      suffix={data ? `the ${data.perPair} latest of each of the ${data.pairs.length} pairs with the most 24h volume` : undefined}
      control={<PanelSegment<SideFilter> label="Side" options={SIDES} value={selection.side} onChange={(side) => onSelect({ side, pages: 1 })} />}
      controlWraps
      capture={shown.length > 0 ? { filename: "spot-latest-trades", claim: chosen ? `The latest trades of ${pairText(chosen.pair)}.` : "The latest trades of the busiest spot pairs." } : false}
      legend={
        data && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: "Each pair covers its own span, written by its name: samples, never added up" },
              { label: "Taker: the side that took the liquidity" },
              { label: `Listened since ${formatReadTime(data.since, "stamp")}` },
              ...listeningItems(data.listening, data.holes),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      door={spotDoor("Markets")}
      skeletonSize={10}
      reserveHeight={560}
      {...state}
    >
      {data && (
        <div ref={boxRef} className="min-w-0">
          <PairChips data={data} value={coin} onChange={(pair) => onSelect({ pair, pages: 1 })} />
          {listed.length === 0 ? (
            <p className="py-6 text-center text-[13px] leading-5 text-text-secondary">{none}</p>
          ) : phone ? (
            <ul data-trade-cards className="-mx-4">
              {shown.map((row) => (
                <PhoneCard
                  key={`${row.pair.coin}-${row.tid}`}
                  head={
                    <>
                      <PairCell pair={row.pair} />
                      {row.side === null ? <NoData reason="The side of this trade is not given" /> : <span className={row.side === "B" ? "text-up" : "text-down"}>{SIDE_WORDS[row.side]}</span>}
                      <span className="mono ml-auto text-[12px] text-text-secondary">{`${secondStamp(row.time)} UTC`}</span>
                    </>
                  }
                  values={[<CardValue key="v" label="Size, $" value={valueCell(row)} />, <CardValue key="b" label="Buyer" value={wallet(row.buyer)} />, <CardValue key="s" label="Seller" value={wallet(row.seller)} />]}
                />
              ))}
            </ul>
          ) : (
            <DataTable caption="The latest trades of the busiest spot pairs" columns={table} rows={shown} rowId={(row) => `${row.pair.coin}-${row.tid}`} rowHeight={32} captureRows={10} />
          )}
          {listed.length > 0 && <ListFoot shown={shown.length} total={listed.length} noun={["trade", "trades"]} more={Math.min(page, listed.length - shown.length)} onMore={() => onSelect({ pages: selection.pages + 1 })} onAll={phone ? undefined : () => onSelect({ pages: Infinity })} />}
        </div>
      )}
    </Panel>
  );
});
