"use client";

import type { DepthSides, OverviewBook, OverviewRow, Role } from "@/services/stable";
import { Coin, Tag, Val } from "../shared/bits";
import { RowName, type FoldColumn } from "../shared/FoldTable";
import { countText, depthText, gapText, plural, priceText, shareText, unitsText, usdText } from "../shared/format";
import { reasonText } from "../shared/labels";

export const stablecoinColumns: readonly FoldColumn<OverviewRow>[] = [
  { id: "symbol", header: "Stablecoin", width: "minmax(0,1fr)", cell: (row) => <RowName sub={row.basis === "reserve" ? "its reserve" : "its real supply"}><Coin symbol={row.symbol} /></RowName> },
  { id: "supply", header: "Counted", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={usdText(row.supplyUsd)} reason={reasonText("STABLE_SUPPLY_NO_DATA")} /> },
  { id: "price", header: "Mid", width: "auto", numeric: true, cell: (row) => <Val text={priceText(row.price)} reason={reasonText(row.priceReason)} /> },
  { id: "gap", header: "vs $1, bp", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={gapText(row.gapBp, false)} reason={reasonText(row.priceReason)} /> },
  { id: "volume", header: "24h volume", width: "auto", numeric: true, cell: (row) => <Val text={usdText(row.volume24hUsd)} reason={reasonText(row.priceReason, "Not read")} /> },
  { id: "holders", header: "Holders", width: "auto", numeric: true, cell: (row) => <Val text={countText(row.holders)} reason={reasonText("STABLE_SPOT_BALANCES_NO_DATA")} /> },
  { id: "spot", header: "In spot balances", width: "auto", numeric: true, cell: (row) => <Val text={unitsText(row.onSpotUnits)} reason={reasonText("STABLE_SPOT_BALANCES_NO_DATA")} /> },
];

/** "deep" when each side holds what the documentation asks within 0.2 %, "thin" when one is under it, else "not decided". */
export const depthWord = (sides: DepthSides) => (sides.bid.requirement === "met" && sides.ask.requirement === "met" ? "deep" : sides.bid.requirement === "below" || sides.ask.requirement === "below" ? "thin" : "not decided");
export const bidAskText = (book: { bid: number | null; ask: number | null }) => (book.bid === null || book.ask === null ? "" : `${priceText(book.bid)} / ${priceText(book.ask)}`);

/** No mid and no gap here: they are in the table of the stablecoins, from the same books. */
export const bookColumns: readonly FoldColumn<OverviewBook>[] = [
  { id: "pair", header: "Pair", width: "minmax(0,1fr)", cell: (row) => <span>{row.symbol}<span className="text-text-secondary">/USDC</span></span> },
  { id: "bidask", header: "Bid / ask", width: "auto", numeric: true, cell: (row) => <Val text={bidAskText(row)} reason={reasonText("STABLE_BOOK_ONE_SIDED")} /> },
  { id: "bid", header: "Bids", width: "auto", numeric: true, phone: true, cell: (row) => depthText(row.within20bp.bid) },
  { id: "ask", header: "Asks", width: "auto", numeric: true, phone: true, cell: (row) => depthText(row.within20bp.ask) },
  { id: "book", header: "Book", width: "auto", cell: (row) => <Tag>{depthWord(row.within20bp)}</Tag> },
];

export const paymentsText = (count: number | null) => (count === null ? "" : count === 0 ? "none" : plural(count, "payment"));
export const roleColumns: readonly FoldColumn<Role>[] = [
  { id: "symbol", header: "Stablecoin", width: "minmax(0,1fr)", cell: (row) => row.symbol },
  { id: "pairs", header: "Spot pairs", width: "auto", numeric: true, cell: (row) => countText(row.pairs) },
  { id: "active", header: "Traded, 24h", width: "auto", numeric: true, cell: (row) => countText(row.activePairs) },
  { id: "share", header: "Of spot volume", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(row.shareOfSpotVolume)} reason="No spot volume read" /> },
  { id: "markets", header: "Live HIP-3 markets", width: "auto", numeric: true, cell: (row) => <Val text={countText(row.hip3?.liveMarkets)} reason={reasonText("STABLE_HIP3_NO_DATA")} /> },
  { id: "oi", header: "Their open interest", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={usdText(row.hip3?.openInterestUsd)} reason={reasonText("STABLE_HIP3_NO_DATA")} /> },
  { id: "yield", header: "Reserve yield", width: "auto", numeric: true, cell: (row) => <Val text={paymentsText(row.reserveYieldPayments)} reason={reasonText("STABLE_LEDGER_NO_DATA")} /> },
];
