"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatMarketPrice, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FillFloor, FillsBlockData, OrderFlowWindow, PerpsMarket } from "@/services/perps";
import { NoData } from "../../shared/checkup/NoData";
import { StatusLine } from "../../shared/checkup/StatusLine";
import { CardValue, PhoneCard, PhoneCards } from "../../shared/checkup/PhoneCards";
import { useIsPhone } from "../../shared/checkup/PhoneFold";
import { useMinWidth } from "../../shared/useMinWidth";
import type { ReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { doorToTab, marketText } from "../../shared/labels";
import { Wallet } from "../../shared/Wallet";
import { LiquidationTag, SideCell } from "../../order-flow/cells";
import { fillClass, FLOORS, floorLabel, floorWords, largeFigures, SIDE_WORDS, timeCell, tradeRows, WINDOWS, type TradeRow } from "../../order-flow/model";


const pick = (answer: PerpsMarket) => answer.trades;
const EXPECTED = ["hypedexer"] as const;

/** The window and the size class the large trades show. */
export interface TradesSelection {
  window: OrderFlowWindow;
  floor: FillFloor;
}

/** The wallets are shown from this width; under it they are the first columns to fold (they are also in the tip of the row). */
const WALLETS_FROM = 1280;

const NO_TAKER = <NoData reason="The side that took the liquidity is not known for this trade" />;
const NO_ACTION = <NoData reason="The direction of the taker is not known for this trade" />;

/**
 * The most recent large trades of the market in a size class (50 at most): when, which side took the liquidity, how
 * large, at what price and with which direction, and the two wallets. Every count and sum is of the trades the back
 * holds, and the figures say since when. A taker that is not known is a dash with its reason, never a guessed side; a
 * column that is a dash on every row folds away. Wallets fold under 1280 px; a phone gets at most ten cards.
 */
export function TradesPanel({ read, selection, onSelect, market }: { read: ReadState<PerpsMarket>; selection: TradesSelection; onSelect: (change: Partial<TradesSelection>) => void; market: string }) {
  const phone = useIsPhone();
  const showWallets = useMinWidth(WALLETS_FROM);
  const isEmpty = useMemo(() => (data: FillsBlockData) => (fillClass(data, selection.floor)?.count ?? 0) === 0, [selection.floor]);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.trades.data ?? null;
  const nowMs = read.data?.updatedAt ?? 0;
  const facts = useMemo(() => (block ? largeFigures(block, selection.floor, nowMs) : null), [block, selection.floor, nowMs]);
  const rows = useMemo(() => {
    const entry = block ? fillClass(block, selection.floor) : null;
    return entry ? tradeRows(entry.newest) : [];
  }, [block, selection.floor]);
  const columns = useMemo<DataTableColumn<TradeRow>[]>(() => {
    const some = (has: (row: TradeRow) => boolean) => rows.some(has);
    const all: Array<DataTableColumn<TradeRow> | null> = [
      { id: "time", header: "Time · UTC", width: "auto", sortValue: (row) => row.timeMs, firstDirection: "desc", cell: (row) => timeCell(row.timeMs) },
      some((row) => row.takerSide !== null) ? { id: "side", header: "Taker side", width: "auto", sortValue: (row) => row.takerSide, cell: (row) => (row.takerSide === null ? NO_TAKER : <SideCell side={row.takerSide} />) } : null,
      { id: "size", header: "Size", width: "auto", numeric: true, sortValue: (row) => row.sizeUsd, cell: (row) => formatUsdFigure(row.sizeUsd) },
      { id: "price", header: "Price", width: "auto", numeric: true, sortValue: (row) => row.px, cell: (row) => formatMarketPrice(row.px) },
      some((row) => row.action !== null || row.liquidation === true)
        ? {
            id: "action",
            header: "Taker action",
            width: "auto",
            sortValue: (row) => row.action,
            cell: (row) =>
              row.action === null && row.liquidation !== true ? (
                NO_ACTION
              ) : (
                <span className="inline-flex items-center gap-2">
                  {row.action}
                  {row.liquidation === true && <LiquidationTag />}
                </span>
              ),
          }
        : null,
      showWallets && some((row) => row.buyer !== null) ? { id: "buyer", header: "Buyer", width: "max-content", captureHide: true, cell: (row) => (row.buyer === null ? <NoData reason="The buyer is not known" /> : <Wallet address={row.buyer} />) } : null,
      showWallets && some((row) => row.seller !== null) ? { id: "seller", header: "Seller", width: "max-content", captureHide: true, cell: (row) => (row.seller === null ? <NoData reason="The seller is not known" /> : <Wallet address={row.seller} />) } : null,
    ];
    return all.filter((column): column is DataTableColumn<TradeRow> => column !== null);
  }, [rows, showWallets]);
  const control = (
    <>
      <PanelSegment label="Size" options={FLOORS.map((entry) => ({ value: String(entry.value), label: entry.label }))} value={String(selection.floor)} onChange={(value) => onSelect({ floor: Number(value) as FillFloor })} />
      <PanelSegment label="Trades window" options={WINDOWS} value={selection.window} onChange={(window: OrderFlowWindow) => onSelect({ window })} />
    </>
  );
  const held = facts?.held ?? null;
  const claim = facts && held ? `${formatCount(facts.trades)} trades of ${floorWords(facts.floorUsd)} or more on ${marketText(market)} are held ${held.label}, ${formatUsdFigure(facts.volumeUsd)} in all.` : undefined;
  const noTaker = <NoData reason="No trade held says who took the liquidity" />;

  if (block && isEmpty(block)) {
    return (
      <StatusLine title="No large trade held" control={control}>
        {`No trade of ${floorWords(selection.floor)} or more on ${marketText(market)} is held for this window.`}
      </StatusLine>
    );
  }

  return (
    <Panel
      id="perps-mkt-trades"
      door={doorToTab("Order flow")}
      title="Large trades"
      suffix={`${floorLabel(selection.floor)} and over`}
      control={control}
      controlWraps
      capture={{ filename: "market-large-trades", claim }}
      figures={
        facts && (
          <Figures>
            <Figure label="Trades held" value={formatCount(facts.trades)} sub={held?.label} />
            <Figure size="sm" label="Traded" value={formatUsdFigure(facts.volumeUsd)} sub="of the trades held" />
            <Figure size="sm" label="Taker buys" value={facts.takerSeen ? formatCount(facts.takerBuy.count) : noTaker} sub={facts.takerSeen ? formatUsdFigure(facts.takerBuy.usd) : undefined} />
            <Figure size="sm" label="Taker sells" value={facts.takerSeen ? formatCount(facts.takerSell.count) : noTaker} sub={facts.takerSeen ? formatUsdFigure(facts.takerSell.usd) : undefined} />
            <Figure size="sm" label="Largest" value={facts.largest ? formatUsdFigure(facts.largest.sizeUsd) : <NoData reason="No trade held" />} sub={facts.largest ? timeCell(facts.largest.timeMs) : undefined} />
            <Figure size="sm" label="Liquidations" value={formatCount(facts.liquidations.count)} sub={facts.liquidationUnknown > 0 ? `not said for ${formatCount(facts.liquidationUnknown)} trades` : formatUsdFigure(facts.liquidations.usd)} />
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
          </>
        )
      }
      skeletonSize={8}
      reserveHeight={phone ? 240 : 480}
      {...state}
    >
      {block &&
        (phone ? (
          <PhoneCards
            rows={rows}
            rowId={(row) => String(row.id)}
            title="Large trades"
            description={`Every large trade of ${marketText(market)} the page lists, newest first.`}
            card={(row) => (
              <PhoneCard
                head={
                  <>
                    <span className="mono text-text-secondary">{timeCell(row.timeMs)}</span>
                    {row.takerSide === null ? NO_TAKER : <SideCell side={row.takerSide} />}
                    {row.liquidation === true && <LiquidationTag />}
                  </>
                }
                values={[<CardValue key="s" label="Size" value={formatUsdFigure(row.sizeUsd)} />, <CardValue key="p" label="Price" value={formatMarketPrice(row.px)} />, <CardValue key="a" label="Taker action" value={row.action ?? NO_ACTION} />]}
              />
            )}
          />
        ) : (
          <DataTable
            caption={`The most recent large trades of ${marketText(market)} of ${floorWords(selection.floor)} or more`}
            columns={columns}
            rows={rows}
            rowId={(row) => String(row.id)}
            rowHeight={32}
            defaultSort={{ column: "time", direction: "desc" }}
            pageSize={10}
            captureRows={8}
            emptyLabel="No large trade held"
            rowTip={(row) => (
              <>
                <TipTitle>
                  {marketText(market)}, {formatUsdFigure(row.sizeUsd)}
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
        ))}
    </Panel>
  );
}
