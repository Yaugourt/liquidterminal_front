import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { NoData } from "../../perpetuals/shared/checkup/NoData";

/** What the lists of trades of the section write the same way. */

/** The side that took liquidity: a side, not good or bad in itself, or the dash when the feed did not say. */
export function sideCell(trade: { side: "B" | "A" | null }) {
  if (trade.side === null) return <NoData reason="The side of this trade is not given" />;
  return <span className={trade.side === "B" ? "text-up" : "text-down"}>{trade.side === "B" ? "Buy" : "Sell"}</span>;
}

/** The legend of the times the trades were not listened to, and of a listening that has stopped. */
export function listeningItems(listening: boolean, holes: ReadonlyArray<{ from: number; to: number | null }>): Array<{ label: string }> {
  const stamp = (at: number) => formatReadTime(at, "stamp");
  return [
    ...(listening ? [] : [{ label: "Not listening now: newer trades are missing" }]),
    ...holes.map((hole) => ({ label: hole.to === null ? `Not listened since ${stamp(hole.from)}` : `Not listened ${stamp(hole.from)} to ${stamp(hole.to)}` })),
  ];
}
