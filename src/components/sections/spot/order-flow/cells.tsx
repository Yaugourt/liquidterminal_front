import { BarCell } from "@/components/socle/RankBar";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { volumeText } from "../shared/labels";
import { PairLinks } from "../shared/TokenLink";
import type { SpotFlowPairRef, SpotFlowPriceReason } from "@/services/spot";
import { OF_VOLUME_REASON, ofVolumeText, SIDE_WORDS } from "./model";

/** The cells the panels and the Report of the Order flow tab of Spot write the same way. */

/** A pair, each of its names the door to the page of the token. */
export function PairCell({ pair }: { pair: SpotFlowPairRef }) {
  return <PairLinks pair={pair} className="min-w-0 truncate font-medium" />;
}

/** A side of an order: a side, not good or bad, in words. */
export function OrderSide({ side }: { side: "B" | "A" }) {
  return <span className={side === "B" ? "text-up" : "text-down"}>{SIDE_WORDS[side]}</span>;
}

const PRICE_REASON: Readonly<Record<SpotFlowPriceReason, string>> = {
  no_context: "Hyperliquid's reading says nothing of this pair",
  no_mid: "The book has no best bid and ask",
  unpriced_quote: "The quote token has no price against USDC",
};

export const priceReasonText = (reason: SpotFlowPriceReason | null): string => (reason === null ? "The pair has no price in dollars" : PRICE_REASON[reason]);

/** A bar under this part of the scale would be a mark of a pixel or two: the figure alone says it. */
const SMALLEST_BAR = 0.02;

/** A dollar figure with its bar on the scale of its column (`max`); none under the smallest bar that reads. */
export function AmountBar({ value, max, side }: { value: number; max: number; side: "B" | "A" }) {
  return (
    <span className="flex w-full min-w-0 items-center justify-end gap-2">
      <span className="min-w-0 flex-1">{max > 0 && value / max >= SMALLEST_BAR && <BarCell segments={[{ value, tone: side === "B" ? "native" : "muted" }]} max={max} />}</span>
      <span className="mono shrink-0">{volumeText(value)}</span>
    </span>
  );
}

/** The dollars ordered against 24 hours of volume, or why there is no figure. */
export function ofVolumeCell(row: { ofVolume: number | null; ofVolumeReason: keyof typeof OF_VOLUME_REASON | null }) {
  if (row.ofVolume !== null) return ofVolumeText(row.ofVolume);
  return <NoData reason={row.ofVolumeReason === null ? "Not known" : OF_VOLUME_REASON[row.ofVolumeReason].long} />;
}
