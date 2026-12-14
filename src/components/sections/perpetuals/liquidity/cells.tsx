import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { bpText, bookWords, costReason, depthReading, depthReason, depthText, imbalanceText, spreadReason, type LiquidityMarket } from "./model";
import type { LiquidityBandBp } from "@/services/perps";
import type { CostSize } from "./model";
import { costOf } from "./model";

/**
 * The cell of a figure that does not exist: an en dash with the reason in a tooltip and in the accessible name. A
 * blank cell and a 0 both say something false ("nothing here", "zero"), so an unknown figure is always this.
 * To move into the kit: the table primitives should draw it for a `null` cell.
 */
export function NoData({ reason, className }: { reason: string; className?: string }) {
  return (
    <span data-no-data role="img" aria-label={`No data: ${reason}`} title={reason} className={cn("text-text-tertiary", className)}>
      {"–"}
    </span>
  );
}

/** The spread of a market in basis points, or the dash with the reason its book gave no spread. */
export const spreadCell = (market: LiquidityMarket): ReactNode => (market.row.spreadBp === null ? <NoData reason={spreadReason(market)} /> : bpText(market.row.spreadBp));

/**
 * The depth within a band: exact, a lower bound (`≥`), or the range when the books leave a wide gap. The tip says
 * which books it was read from and gives each side's range.
 */
export function depthCell(market: LiquidityMarket, bp: LiquidityBandBp): ReactNode {
  const reading = depthReading(market.row.bands[bp]);
  if (reading === null) return <NoData reason={depthReason(market, bp)} />;
  return <span title={`Within ${bp} bp of the mid, both sides: ${bookWords(market.row.bands[bp])}`}>{depthText(reading)}</span>;
}

/** The imbalance of a band: how much more rests on the bid side (+) or the ask side (-). */
export function imbalanceCell(market: LiquidityMarket, bp: LiquidityBandBp): ReactNode {
  const band = market.row.bands[bp];
  return band.imbalance === null ? <NoData reason={depthReason(market, bp)} /> : <span title="Bid depth minus ask depth, over their sum">{imbalanceText(band.imbalance)}</span>;
}

/** The cost of a market order, or the dash with the reason it was not read. The tip says how much of the hour the book could fill it. */
export function costCell(market: LiquidityMarket, size: CostSize): ReactNode {
  const value = costOf(market, size);
  if (value === null) return <NoData reason={costReason(market)} />;
  const filled = market.cost?.measurablePct?.[size];
  return <span title={filled == null ? undefined : `The book could fill this order in ${filled}% of the minutes read`}>{bpText(value)}</span>;
}

/** The label of a market whose last read is older than two periods of its tier. */
export function StaleTag() {
  return (
    <span title="The read of this market is older than expected" className="ml-1.5 inline-flex h-5 items-center whitespace-nowrap rounded-[3px] border border-warning/40 px-1.5 font-sans text-[12px] font-medium leading-4 text-warning">
      Stale
    </span>
  );
}

/** The bar of a depth column: exposes its value to the layout gate, and is not drawn for a value that is unknown or 0. */
export function DepthBar({ value, max, tone }: { value: number | null; max: number; tone: "native" | "hip3" }) {
  if (value === null || value <= 0) return null;
  return (
    <span aria-hidden data-bar data-value={value} className="flex w-full min-w-0 items-center">
      <i style={{ width: `${Math.max(0.3, (value / max) * 100).toFixed(2)}%` }} className={cn("block h-2 min-w-px rounded-[1px]", tone === "native" ? "bg-text-primary" : "bg-series-1")} />
    </span>
  );
}
