import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { compactCount, compactUsd, formatCount, formatPct, signedCompactUsd } from "@/lib/formatters/numberFormatting";
import type { Block, FileWindow, SizeClassKey } from "@/services/traders";
// From the file itself: the checks of scripts/ load this one without the HTTP layer.
import { TRADERS_REASON } from "@/services/traders/types";

/**
 * The words and number formats of the Traders section. Every helper gives an empty string for a value it does not have:
 * the cell then draws `NoData` with its reason, never a dash typed by hand and never 0.
 */

/** From here up a sum is written in trillions (`$12.77T`), which the shared formatter does not do. Under it, rounding still gives billions. */
const TRILLIONS_FROM = 999.995e9;
const trillionsText = (value: number) => `$${(Math.abs(value) / 1e12).toFixed(2)}T`;
const isNumber = (value: number | null | undefined): value is number => typeof value === "number" && Number.isFinite(value);

/** Dollars; nothing at all is `$0`, never `$0.00`, which reads as a rounded amount. */
export function usdText(value: number | null | undefined): string {
  if (!isNumber(value)) return "";
  if (value === 0) return "$0";
  return Math.abs(value) >= TRILLIONS_FROM ? `${value < 0 ? "-" : ""}${trillionsText(value)}` : compactUsd(value, { fallback: "" });
}
/** Dollars with their sign; zero has none. */
export function signedUsdText(value: number | null | undefined): string {
  if (!isNumber(value)) return "";
  if (value === 0) return "$0";
  return Math.abs(value) >= TRILLIONS_FROM ? `${value < 0 ? "-" : "+"}${trillionsText(value)}` : signedCompactUsd(value, { fallback: "" });
}
export const countText = (value: number | null | undefined) => formatCount(value, { fallback: "" });

/** A fraction as a percent with one decimal; a share above zero that rounds to 0.0% reads `<0.1%`. */
export const pctText = (fraction: number | null | undefined) =>
  typeof fraction === "number" && fraction > 0 && fraction < 0.0005 ? "<0.1%" : formatPct(fraction, { decimals: 1, fallback: "" });

/** A change the data source gives in percent (-7.7 is -7.7 %). */
export const changePercentText = (percent: number | null | undefined) => formatPct(percent, { from: "percent", decimals: 2, signed: true, fallback: "" });

export const stampText = (ms: number | null | undefined) => (ms == null ? "" : formatReadTime(ms, "stamp"));
export const clockText = (ms: number | null | undefined) => (ms == null ? "" : formatReadTime(ms, "clock").replace(/:\d\d UTC$/, " UTC"));

/** Shares under this are written but not drawn: a bar of one pixel says nothing. */
export const BAR_FLOOR = 0.005;

export const WINDOW_TEXT: Record<FileWindow, string> = { day: "Day", week: "Week", month: "Month", allTime: "All time" };
export const WINDOW_SHORT: Record<FileWindow, string> = { day: "24h", week: "7d", month: "30d", allTime: "all time" };

export const SIZE_TEXT: Record<SizeClassKey, string> = {
  under1k: "Under $1K",
  "1kTo10k": "$1K to $10K",
  "10kTo100k": "$10K to $100K",
  "100kTo1m": "$100K to $1M",
  "1mTo10m": "$1M to $10M",
  "10mPlus": "$10M or more",
};

/** Why a figure is missing, in words, from the reasons of its block. */
export function reasonText(reasons: readonly string[], fallback = "This figure was not read"): string {
  const r = TRADERS_REASON;
  if (reasons.includes(r.samplesNotRead)) return "Our stored samples could not be read";
  if (reasons.includes(r.fileNoCopy)) return "Hyperliquid's ranking file could not be read";
  if (reasons.includes(r.activeNotRead)) return "The 24 hour count could not be read from the data source";
  if (reasons.includes(r.rankingNotRead)) return "A ranking could not be read from the data source";
  if (reasons.includes(r.seriesEmpty)) return "No hourly sample is stored yet";
  if (reasons.includes(r.activeListNotRead)) return "The list of the most active addresses could not be read from the data source";
  if (reasons.includes(r.liquidationsNotRead)) return "The liquidations of the window are not stored";
  if (reasons.includes(r.positionsNoCopy)) return "The positioning loop has not left the open positions yet";
  if (reasons.includes(r.ratesNoCopy)) return "The current funding rates could not be read";
  if (reasons.includes(r.feesEmpty)) return "No daily sample of the fees is stored yet";
  if (reasons.includes(r.liquidatedDaysEmpty)) return "No whole day of liquidations is stored yet";
  if (reasons.includes(r.btcNoCopy)) return "The daily BTC prices have not been read yet";
  if (reasons.includes(r.cohortNoCopy)) return "The positioning cohort has not been read yet";
  return fallback;
}

/** Reasons that say the read went well and found nothing stored yet. */
const NOT_STORED: readonly string[] = [TRADERS_REASON.seriesEmpty, TRADERS_REASON.feesEmpty, TRADERS_REASON.liquidatedDaysEmpty];

/** True when a block was read and nothing is stored yet; a read that failed is never that. */
export const notStoredYet = (reasons: readonly string[]) => !reasons.includes(TRADERS_REASON.samplesNotRead) && NOT_STORED.some((reason) => reasons.includes(reason));

/** The line of a Report chapter without figures: none stored yet, or a read that failed, never one for the other. */
export const missingText = (what: string, block?: Block<unknown> | null) => (block && notStoredYet(block.reasons) ? `${reasonText(block.reasons)}.` : `${what} could not be read for this Report.`);

/**
 * The sentence a Report adds to figures that are out of date, where the Screen marks the panel; empty when they are not.
 * `at` is the time of the figures when it is not the time of their read: the last sample of a series that stopped.
 */
export function oldText(block: Block<unknown> | null | undefined, at: number | null = block?.readAt ?? null): string {
  return block?.status === "stale" && block.data !== null && at !== null ? ` Out of date: these figures are of ${stampText(at)}.` : "";
}

/** What to add to a count of liquidations when hours of its window hold none in our table; null when they all hold some. */
export const shortCountText = (read: { hours: number; emptyHours?: number | null }) => (read.emptyHours ? `${read.emptyHours} of the ${read.hours} hours hold no liquidation in our table: the counts may be short` : null);

/** The note under a list whose vault marks are missing. */
export const vaultsMissing = (reasons: readonly string[]) => reasons.includes(TRADERS_REASON.vaultsNoCopy);

/** The source line of the names: they are the holders' own words, from one file. */
export const NAME_NOTE = "Name set by the holder in Hyperliquid's ranking file";

export const compactCountText = (value: number) => compactCount(value, { fallback: "" });
export const pctSignedText = (fraction: number | null | undefined) => formatPct(fraction, { decimals: 1, signed: true, fallback: "" });

/** A share with its sign, one decimal; one that is not zero and rounds to 0.0% reads `+<0.1%` or `-<0.1%`. */
export const signedShareText = (fraction: number | null | undefined) =>
  typeof fraction === "number" && fraction !== 0 && Math.abs(fraction) < 0.0005 ? `${fraction > 0 ? "+" : "-"}<0.1%` : pctSignedText(fraction);

/** A round ratio written whole, for the name of a line: 0.0001 is `0.01%`, never `<0.1%`. */
export const ratioText = (ratio: number) => formatPct(ratio, { decimals: 2, fallback: "" }).replace(/\.00%$/, "%").replace(/(\.\d)0%$/, "$1%");
