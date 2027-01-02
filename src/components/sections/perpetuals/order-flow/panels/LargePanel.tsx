"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatMarketPrice, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FillFloor, FillsBlockData, OrderFlowWindow, PerpsOrderFlow } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { Wallet } from "../../shared/Wallet";
import { LiquidationTag, SideCell } from "../cells";
import { FLOORS, floorLabel, floorWords, largeFigures, SIDE_WORDS, timeCell, tradeRows, WINDOWS, fillClass, type TradeRow } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";

const pick = (answer: PerpsOrderFlow) => answer.fills;

/** The window and the size class the large trades show: owned by the page, which hands the same choice to the Report and to the market table. */
export interface LargeSelection {
  window: OrderFlowWindow;
  floor: FillFloor;
}

/**
 * The most recent large trades of a size class (50 at most): when, on which market, which side took the liquidity,
 * how large, at what price, with which direction, and the two wallets. Every count and sum is of the trades the back
 * holds, and the figures say since when ("since 11:02 UTC") or that the whole window is held. A taker that is not
 * known is an empty cell, never a guessed side; a liquidation is marked, and an unknown marker is empty.
 * The read is the one of the window on screen: while the other window loads the panel shows its loading state.
 */
export function LargePanel({ read, selection, onSelect }: { read: OrderFlowRead; selection: LargeSelection; onSelect: (change: Partial<LargeSelection>) => void }) {
  const isEmpty = useMemo(() => (data: FillsBlockData) => (fillClass(data, selection.floor)?.count ?? 0) === 0, [selection.floor]);
  const state = useOrderFlowPanel(read, pick, { isEmpty });
  const block = read.data?.fills.data ?? null;
  const nowMs = read.data?.updatedAt ?? 0;
  const facts = useMemo(() => (block ? largeFigures(block, selection.floor, nowMs) : null), [block, selection.floor, nowMs]);
  const rows = useMemo(() => {
    const entry = block ? fillClass(block, selection.floor) : null;
    return entry ? tradeRows(entry.newest) : [];
  }, [block, selection.floor]);
  const columns = useMemo<DataTableColumn<TradeRow>[]>(
    () => [
      { id: "time", header: "Time · UTC", width: "auto", sortValue: (row) => row.timeMs, firstDirection: "desc", cell: (row) => timeCell(row.timeMs) },
      { id: "market", header: "Market", width: "minmax(72px,max-content)", sortValue: (row) => marketText(row.market), cell: (row) => <MarketName id={row.market} href={marketHref(row.market)} /> },
      { id: "side", header: "Taker side", width: "auto", sortValue: (row) => row.takerSide, cell: (row) => <SideCell side={row.takerSide} /> },
      { id: "size", header: "Size", width: "auto", numeric: true, sortValue: (row) => row.sizeUsd, cell: (row) => formatUsdFigure(row.sizeUsd) },
      { id: "price", header: "Price", width: "auto", numeric: true, sortValue: (row) => row.px, cell: (row) => formatMarketPrice(row.px) },
      {
        id: "action",
        header: "Taker action",
        width: "auto",
        sortValue: (row) => row.action,
        cell: (row) =>
          row.action === null && row.liquidation !== true ? null : (
            <span className="inline-flex items-center gap-2">
              {row.action}
              {row.liquidation === true && <LiquidationTag />}
            </span>
          ),
      },
      { id: "buyer", header: "Buyer", width: "max-content", captureHide: true, cell: (row) => (row.buyer === null ? null : <Wallet address={row.buyer} />) },
      { id: "seller", header: "Seller", width: "max-content", captureHide: true, cell: (row) => (row.seller === null ? null : <Wallet address={row.seller} />) },
    ],
    []
  );
  const held = facts?.held ?? null;
  const claim = facts && held ? `${formatCount(facts.trades)} trades of ${floorWords(facts.floorUsd)} or more are held ${held.label}, ${formatUsdFigure(facts.volumeUsd)} in all.` : undefined;

  return (
    <Panel
      id="perps-of-large"
      title="Large trades"
      suffix={`${floorLabel(selection.floor)} and over`}
      emptyLabel="No large trade held"
      control={
        <>
          <PanelSegment label="Size" options={FLOORS.map((entry) => ({ value: String(entry.value), label: entry.label }))} value={String(selection.floor)} onChange={(value) => onSelect({ floor: Number(value) as FillFloor })} />
          <PanelSegment label="Window" options={WINDOWS} value={selection.window} onChange={(window: OrderFlowWindow) => onSelect({ window })} />
        </>
      }
      controlWraps
      capture={{ filename: "order-flow-large-trades", claim }}
      figures={
        facts && (
          <Figures>
            <Figure label="Trades held" value={formatCount(facts.trades)} sub={held?.label} />
            <Figure size="sm" label="Traded" value={formatUsdFigure(facts.volumeUsd)} sub="of the trades held" />
            <Figure size="sm" label="Taker buys" value={facts.takerSeen ? formatCount(facts.takerBuy.count) : ""} sub={facts.takerSeen ? formatUsdFigure(facts.takerBuy.usd) : undefined} />
            <Figure size="sm" label="Taker sells" value={facts.takerSeen ? formatCount(facts.takerSell.count) : ""} sub={facts.takerSeen ? formatUsdFigure(facts.takerSell.usd) : undefined} />
            <Figure size="sm" label="Largest" value={formatUsdFigure(facts.largest?.sizeUsd ?? null)} sub={facts.largest ? marketText(facts.largest.market) : undefined} />
            <Figure size="sm" label="Liquidations" value={formatCount(facts.liquidations.count)} sub={facts.liquidationUnknown > 0 ? `${formatCount(facts.liquidationUnknown)} not known` : formatUsdFigure(facts.liquidations.usd)} />
          </Figures>
        )
      }
      legend={
        facts && (
          <>
            <Legend items={[{ label: "Taker buy", tone: "native" }, { label: "Taker sell", tone: "muted" }]} />
            {held && <Legend items={[{ label: `Of the trades held, ${held.label}` }]} />}
            <Legend items={[{ label: `Newest ${formatCount(facts.listed)} of ${formatCount(facts.trades)} listed` }]} />
            {facts.takerInferred > 0 && <Legend items={[{ label: "Taker: the side that paid the higher fee rate" }]} />}
            {facts.liquidations.count > 0 && <Legend items={[{ label: "Liquidations are counted apart from buys and sells" }]} />}
          </>
        )
      }
      skeletonSize={10}
      reserveHeight={620}
      {...state}
    >
      {block && (
        <DataTable phoneColumns={["time", "side", "size"]}
          caption={`The most recent large trades of ${floorWords(selection.floor)} or more`}
          columns={columns}
          rows={rows}
          rowId={(row) => String(row.id)}
          rowHeight={32}
          defaultSort={{ column: "time", direction: "desc" }}
          pageSize={20}
          captureRows={8}
          emptyLabel="No large trade held"
          rowTip={(row) => (
            <>
              <TipTitle>
                {marketText(row.market)}, {formatUsdFigure(row.sizeUsd)}
              </TipTitle>
              <TipLine>
                <TipFigure label="Trade" value={String(row.id)} />
                {row.takerSide !== null && <TipFigure label="Taker" value={SIDE_WORDS[row.takerSide].toLowerCase()} />}
              </TipLine>
              <span className="block text-text-secondary">
                {row.takerBasis === "fee" ? "The taker is the fill that paid the higher fee rate" : row.takerBasis === "flag" ? "The taker is flagged by the exchange" : "The taker is not known"}
                {row.liquidation === null ? ". Liquidation not known" : ""}
              </span>
            </>
          )}
        />
      )}
    </Panel>
  );
}
