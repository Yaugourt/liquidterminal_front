"use client";

import type { DepthSides, PegBook, PegTrading } from "@/services/stable";
import { Tag, Val } from "../shared/bits";
import { RowName, type FoldColumn } from "../shared/FoldTable";
import { costText, countText, depthText, gapText, priceText, REQUIREMENT, shareText, sizeText, usdText } from "../shared/format";
import { reasonText } from "../shared/labels";
import { hourText, type TradingHour } from "./hours";

export type Side = "sell" | "buy";

const both = (sides: DepthSides) => `${depthText(sides.bid)} / ${depthText(sides.ask)}`;
/** One word for the two sides: the weaker of the two decides. */
export const verdict = (sides: DepthSides) => REQUIREMENT[sides.bid.requirement === "below" || sides.ask.requirement === "below" ? "below" : sides.bid.requirement === "met" && sides.ask.requirement === "met" ? "met" : "notDecided"];

const pairName = (symbol: string) => (
  <span>
    {symbol}
    <span className="text-text-secondary">/USDC</span>
  </span>
);

const costColumn = (side: Side, index: number, orderUsd: number): FoldColumn<PegBook> => ({
  id: `cost${index}`,
  header: `${side === "sell" ? "Sell" : "Buy"} ${sizeText(orderUsd)}, bp`,
  width: "auto",
  numeric: true,
  cell: (row) => <Val text={costText(row[side][index]?.bp)} reason={reasonText(row[side][index]?.reason)} />,
});

/** The books. A thin market has figures and no judgement. */
export const pairColumns = (side: Side, orders: readonly number[]): readonly FoldColumn<PegBook>[] => [
  { id: "pair", header: "Pair", width: "minmax(0,1fr)", cell: (row) => <RowName sub={row.thin ? <Tag>thin</Tag> : undefined}>{pairName(row.symbol)}</RowName> },
  { id: "mid", header: "Mid", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={priceText(row.mid)} reason={reasonText(row.midReason)} /> },
  { id: "gap", header: "vs $1, bp", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={gapText(row.gapBp, false)} reason={reasonText(row.midReason)} /> },
  { id: "spread", header: "Spread, bp", width: "auto", numeric: true, cell: (row) => <Val text={costText(row.spreadBp)} reason={reasonText("STABLE_BOOK_ONE_SIDED")} /> },
  { id: "d20", header: "Within 0.2%, bids / asks", width: "auto", numeric: true, cell: (row) => both(row.within20bp) },
  { id: "d100", header: "Within 1%", width: "auto", numeric: true, cell: (row) => both(row.within100bp) },
  ...orders.map((orderUsd, index) => costColumn(side, index, orderUsd)),
  { id: "requirement", header: "0.2% / 1%", width: "auto", cell: (row) => (row.thin ? <Val text="" reason="Not judged: this stablecoin is not counted" /> : `${verdict(row.within20bp)} / ${verdict(row.within100bp)}`) },
];

/** The books in the Report: what the page gives in more columns than a sheet holds is folded into fewer. */
export const pairReportColumns: readonly FoldColumn<PegBook>[] = [
  { id: "pair", header: "Pair", width: "minmax(0,1fr)", cell: (row) => pairName(row.symbol) },
  { id: "mid", header: "Mid", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={priceText(row.mid)} reason={reasonText(row.midReason)} /> },
  { id: "gap", header: "vs $1, bp", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={gapText(row.gapBp, false)} reason={reasonText(row.midReason)} /> },
  { id: "d20", header: "Within 0.2%, bids / asks", width: "auto", numeric: true, cell: (row) => both(row.within20bp) },
  { id: "d100", header: "Within 1%", width: "auto", numeric: true, cell: (row) => both(row.within100bp) },
];
export const costReportColumns = (orders: readonly number[]): readonly FoldColumn<PegBook & { side: Side }>[] => [
  { id: "pair", header: "Order", width: "minmax(0,1fr)", cell: (row) => `${row.side === "sell" ? "Sell" : "Buy"} ${row.symbol}` },
  ...orders.map((orderUsd, index) => ({ id: `o${index}`, header: `${sizeText(orderUsd)}, bp`, width: "auto", numeric: true, phone: true, cell: (row: PegBook & { side: Side }) => <Val text={costText(row[row.side][index]?.bp)} reason={reasonText(row[row.side][index]?.reason)} /> })),
];

export const tradingColumns: readonly FoldColumn<PegTrading>[] = [
  { id: "pair", header: "Pair", width: "minmax(0,1fr)", cell: (row) => pairName(row.symbol) },
  { id: "v24", header: "24h volume", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={usdText(row.volume24hUsd)} reason="Not read" /> },
  { id: "share", header: "Of the real supply", width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.volumeShareOfRealSupply)} reason={reasonText("STABLE_SUPPLY_NO_DATA")} /> },
  { id: "v14", header: "14 day volume", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.volume14dUsd) },
  { id: "t14", header: "14 day trades", width: "auto", numeric: true, cell: (row) => countText(row.trades14d) },
  { id: "median", header: "Median trades an hour", width: "auto", numeric: true, cell: (row) => <Val text={countText(row.medianTradesAnHour)} reason="No hour with a trade" /> },
  { id: "hours", header: "Hours with a trade", width: "auto", numeric: true, cell: (row) => countText(row.hoursTraded14d) },
];

/** The hours of the UTC day in the Report. `usd`: the volume of the whole window, for the shares. */
export const hoursColumns = (usd: number): readonly FoldColumn<TradingHour>[] => [
  { id: "hour", header: "Hour, UTC", width: "minmax(0,1fr)", cell: (row) => hourText(row.hour) },
  { id: "median", header: "Median", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.medianUsd) },
  { id: "half", header: "Half of the days between", width: "auto", numeric: true, cell: (row) => `${usdText(row.lowUsd)} and ${usdText(row.highUsd)}` },
  { id: "share", header: "Of the volume", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(usd > 0 ? row.usd / usd : null)} reason="No trade in the window" /> },
];
