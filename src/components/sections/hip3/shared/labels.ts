import retiredStablecoin from "@/lib/retired-stablecoin.json";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatPct, formatPoints } from "@/lib/formatters/numberFormatting";
import type { Hip3Collateral } from "@/services/hip3";

/**
 * A fraction as a percent with one decimal (`0.194` is `19.4%`); empty when it is not known. A share that is not zero
 * but rounds to `0.0%` reads `<0.1%`: only a real zero reads `0.0%`.
 */
export const pctText = (fraction: number | null | undefined) =>
  typeof fraction === "number" && fraction > 0 && fraction < 0.0005 ? "<0.1%" : formatPct(fraction, { decimals: 1, fallback: "" });

/** A signed change as a percent with one decimal (`+8.9%`); empty when it is not known. */
export const changeText = (fraction: number | null | undefined) => formatPct(fraction, { decimals: 1, signed: true, fallback: "" });

/** A gap in basis points with one decimal, no unit (the panel says "bp"); empty when it is not known. */
export const bpText = (bp: number | null | undefined) => formatPoints(bp, { fallback: "" });

/** A signed gap in basis points (`+160.6`, `-4.2`). */
export const signedBpText = (bp: number | null | undefined) => formatPoints(bp, { signed: true, fallback: "" });

/** The UTC date of an instant (epoch ms) or of a `2026-12-07` day, with its year: `7 Dec 2026`. */
export function dateText(value: number | string): string {
  const date = typeof value === "string" ? new Date(`${value}T00:00:00Z`) : new Date(value);
  return `${formatUtcDay(value)} ${date.getUTCFullYear()}`;
}

/** The UTC day and time of an instant, for a tip or a table: `7 Dec, 14:02 UTC`. */
export const instantText = (ms: number) => `${formatUtcDay(ms)}, ${formatUtcClock(ms)} UTC`;

/** The `hh h mm m` span the auction page writes for the time left (`9h 26m`). */
export function spanText(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  return hours > 0 ? `${hours}h ${rest}m` : `${minutes}m`;
}

/** Spot tokens the site never names as a collateral, by index: a stablecoin that is no longer issued (product decision of 2026-12-07). */
const RETIRED_COLLATERAL: ReadonlySet<number> = new Set([retiredStablecoin.index]);
/** Why a retired collateral is not named, for the no-data mark that stands in its place. */
export const RETIRED_COLLATERAL_REASON = "The collateral of this DEX is a stablecoin that is no longer issued";

/**
 * The collateral of a DEX as a word: its symbol, or its token number when the symbol is not known. A retired stablecoin is
 * never written: its text is empty and `retired` is set, so a cell draws the no-data mark with its reason instead.
 */
export const collateralText = (collateral: Hip3Collateral | null): { text: string; known: boolean; retired: boolean } => {
  if (collateral === null) return { text: "", known: false, retired: false };
  if (RETIRED_COLLATERAL.has(collateral.tokenId)) return { text: "", known: true, retired: true };
  return collateral.symbol !== null ? { text: collateral.symbol, known: true, retired: false } : { text: `Token ${collateral.tokenId}`, known: false, retired: false };
};
