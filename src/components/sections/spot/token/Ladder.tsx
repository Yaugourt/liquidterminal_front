import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { L4BookLevel } from "@/services/market/orderbook";
import { fixedPrice, priceDecimals, sizeText } from "../shared/figures";
import { unitHead } from "./format";

interface Row {
  price: number;
  size: number;
  /** What rests from the best price to this level, in the quote token. */
  total: number;
}

/** A side of the book from its best price, each level with what rests up to it. */
export function cumulate(levels: readonly L4BookLevel[], count: number): Row[] {
  let total = 0;
  return levels.slice(0, count).map(([price, size]) => {
    total += price * size;
    return { price, size, total };
  });
}

/** A capture image holds this many levels a side, the best ones, on tighter lines. */
const CAPTURE_LEVELS = 5;

const GRID = "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3";

/** `rows` as drawn: the asks have their best price last, the bids first. */
function Side({ rows, max, tone, decimals, totalText }: { rows: readonly Row[]; max: number; tone: "up" | "down"; decimals: number; totalText: (total: number) => string }) {
  return (
    <>
      {rows.map((row, index) => (
        <div role="row" key={row.price} data-book-row={tone} className={cn(GRID, "relative h-5 text-[12px] leading-5 [[data-capture-frame]_&]:h-4 [[data-capture-frame]_&]:leading-4", (tone === "down" ? rows.length - 1 - index : index) >= CAPTURE_LEVELS && "[[data-capture-frame]_&]:hidden")}>
          <span aria-hidden className={cn("absolute inset-y-px right-0 rounded-[2px]", tone === "up" ? "bg-up/10" : "bg-down/10")} style={{ width: `${max > 0 ? (row.total / max) * 100 : 0}%` }} />
          <span role="cell" className={cn("mono relative", tone === "up" ? "text-up" : "text-down")}>
            {fixedPrice(row.price, decimals)}
          </span>
          <span role="cell" className="mono relative text-right">
            {sizeText(row.size)}
          </span>
          <span role="cell" className="mono relative text-right text-text-secondary">
            {totalText(row.total)}
          </span>
        </div>
      ))}
    </>
  );
}

/**
 * The ladder of one book: asks above, the best one nearest the middle, bids below. The total adds up what rests from the
 * best price, in dollars at the price of the quote token, or in the quote token when it has none. The ladder writes no
 * spread, depth or cost: those are of the books copy, in the strip above, with the time of their read.
 * To move into the kit: the HIP-4 market page has the same ladder.
 */
export function Ladder({ bids, asks, levels, unit, quote, quoteUsd }: { bids: readonly L4BookLevel[]; asks: readonly L4BookLevel[]; levels: number; unit: string; quote: string; quoteUsd: number | null }) {
  const down = cumulate(asks, levels);
  const up = cumulate(bids, levels);
  const max = Math.max(down.at(-1)?.total ?? 0, up.at(-1)?.total ?? 0);
  const decimals = priceDecimals([...down, ...up].map((row) => row.price));
  const totalText = (total: number) => (quoteUsd === null ? sizeText(total) : formatUsdFigure(total * quoteUsd));
  const missing = asks.length === 0 ? "No ask rests" : bids.length === 0 ? "No bid rests" : null;
  // The image keeps the first rows of a table: every row is asked for, and the far levels are hidden there.
  return (
    <div role="table" aria-label="Order book: asks above, bids below" data-ladder data-capture-rows={levels * 2}>
      <div role="row" className={cn(GRID, "pb-1 text-[12px] leading-4 text-text-secondary")}>
        <span role="columnheader">{unitHead("Price", quote)}</span>
        <span role="columnheader" className="text-right">{unitHead("Size", unit)}</span>
        <span role="columnheader" className="text-right">{quoteUsd === null ? unitHead("Total", quote) : "Total"}</span>
      </div>
      <Side rows={[...down].reverse()} max={max} tone="down" decimals={decimals} totalText={totalText} />
      <div data-book-middle className={cn("my-1 border-t border-border-strong", missing !== null && "pt-1 text-[12px] leading-4 text-text-secondary")}>
        {missing}
      </div>
      <Side rows={up} max={max} tone="up" decimals={decimals} totalText={totalText} />
    </div>
  );
}
