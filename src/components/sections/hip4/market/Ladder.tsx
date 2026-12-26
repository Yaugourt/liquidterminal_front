import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { L4BookLevel } from "@/services/market/orderbook";

/** A price of the book, always to five decimals so the column reads down. */
export const bookPrice = (price: number): string => price.toFixed(5);

interface Row {
  price: number;
  size: number;
  total: number;
}

/** A side of the book from its best price, each level with the contracts resting up to it. */
export function cumulate(levels: readonly L4BookLevel[], count: number): Row[] {
  let total = 0;
  return levels.slice(0, count).map(([price, size]) => {
    total += size;
    return { price, size, total };
  });
}

const GRID = "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3";

function Side({ rows, max, tone }: { rows: readonly Row[]; max: number; tone: "up" | "down" }) {
  return (
    <>
      {rows.map((row) => (
        <div role="row" key={row.price} data-book-row={tone} className={cn(GRID, "relative h-5 text-[12px] leading-5")}>
          <span aria-hidden className={cn("absolute inset-y-px right-0 rounded-[2px]", tone === "up" ? "bg-up/10" : "bg-down/10")} style={{ width: `${max > 0 ? (row.total / max) * 100 : 0}%` }} />
          <span role="cell" className={cn("mono relative", tone === "up" ? "text-up" : "text-down")}>
            {bookPrice(row.price)}
          </span>
          <span role="cell" className="mono relative text-right">
            {formatCount(row.size)}
          </span>
          <span role="cell" className="mono relative text-right text-text-secondary">
            {formatCount(row.total)}
          </span>
        </div>
      ))}
    </>
  );
}

/**
 * The ladder of one book: asks above, the best one nearest the middle, bids below, and between them the spread of the two
 * best prices (left out for a closed market, whose orders are not a quote). Contracts add up from the best price.
 */
export function Ladder({ bids, asks, levels, spread = true }: { bids: readonly L4BookLevel[]; asks: readonly L4BookLevel[]; levels: number; spread?: boolean }) {
  const down = cumulate(asks, levels);
  const up = cumulate(bids, levels);
  const max = Math.max(down.at(-1)?.total ?? 0, up.at(-1)?.total ?? 0);
  const gap = asks.length > 0 && bids.length > 0 ? asks[0][0] - bids[0][0] : null;
  const middle = asks.length === 0 ? "No ask rests" : bids.length === 0 ? "No bid rests" : null;
  return (
    <div role="table" aria-label="Order book: asks above, bids below" data-ladder>
      <div role="row" className={cn(GRID, "pb-1 text-[12px] leading-4 text-text-secondary")}>
        <span role="columnheader">Price</span>
        <span role="columnheader" className="text-right">
          Contracts
        </span>
        <span role="columnheader" className="text-right">
          Total
        </span>
      </div>
      <Side rows={[...down].reverse()} max={max} tone="down" />
      <div role="row" data-book-middle className="my-1 flex min-h-6 items-center border-y border-border-subtle text-[12px] leading-4 text-text-secondary">
        <span role="cell">
          {middle ?? (spread && gap !== null ? (
            <>
              {"Spread "}
              <b className="mono text-[14px] font-medium text-text-primary">{bookPrice(gap)}</b>
            </>
          ) : (
            "Asks above, bids below"
          ))}
        </span>
      </div>
      <Side rows={up} max={max} tone="up" />
    </div>
  );
}
