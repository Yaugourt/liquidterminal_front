import type { ReactNode } from "react";
import { formatPct, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";

/** The direction of a price move, for the colour of its figure. */
export const directionTone = (value: number | null) => (value === null ? undefined : value > 0 ? ("up" as const) : value < 0 ? ("down" as const) : undefined);

/** A signed change, coloured by its direction. */
export const changeCell = (value: number | null) => {
  if (value === null) return null;
  const tone = directionTone(value);
  return <span className={tone === "up" ? "text-up" : tone === "down" ? "text-down" : undefined}>{formatPct(value, { signed: true, decimals: 2 })}</span>;
};

/** The small label of a market listed at its open interest cap. */
export function AtCapTag() {
  return <span className="inline-flex h-5 items-center whitespace-nowrap rounded-[3px] border border-brand/35 bg-brand/10 px-1.5 font-sans text-[12px] font-medium leading-4 text-text-primary">At cap</span>;
}

/**
 * The Cap used cell of a market table: "At cap" for a market Hyperliquid lists at its cap, otherwise the share of
 * its cap in dollars that a HIP-3 market uses, and an empty cell for a native market (it has no cap in dollars).
 */
export const capUsedCell = (atCap: boolean | null, capUsedPct: number | null): ReactNode => (atCap === true ? <AtCapTag /> : capUsedPct === null ? null : formatShare(capUsedPct, 100));

/** A result in dollars, in the colour of its direction: a gain is up, a loss down (a result, not a side). */
export const resultCell = (value: number | null) => {
  if (value === null) return null;
  const tone = directionTone(value);
  return <span className={tone === "up" ? "text-up" : tone === "down" ? "text-down" : undefined}>{formatUsdFigure(value, { signed: true })}</span>;
};
