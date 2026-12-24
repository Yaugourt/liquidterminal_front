import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4ResultDetail, Hip4ResultKind, Hip4SettledBreakdown, Hip4SettledRow, Hip4SettledSort } from "@/services/hip4";
import { deployerLabel } from "../shared/DeployerName";
import { categoryText, closesText } from "../shared/labels";
import { dayWithYear, secondsText } from "../activity/labels";

/** The words of the Settled tab: results, instants, delays, and the reasons of its dashes. */

export const KIND_TEXT: Readonly<Record<Hip4ResultKind, string>> = { yes: "Yes", no: "No", fraction: "Fraction" };

/** The colour of each result, the same on the days chart and its legend. */
export const KIND_CLASS: Readonly<Record<Hip4ResultKind, { fill: string; swatch: string }>> = {
  yes: { fill: "fill-series-1", swatch: "bg-series-1" },
  no: { fill: "fill-series-2", swatch: "bg-series-2" },
  fraction: { fill: "fill-series-3", swatch: "bg-series-3" },
};

export const DETAIL_TEXT: Readonly<Record<Hip4ResultDetail, string>> = { price: "Price given", none: "No detail given" };

/** `0.62`: the part of 1 USDC a fraction pays to Yes, as the source gives it. */
export const fractionText = (fraction: number): string => fraction.toLocaleString("en-US", { maximumFractionDigits: 6 });

/** The result of a row: `Yes`, `No`, or the fraction itself. */
export const resultText = ({ kind, fraction }: Hip4SettledRow["result"]): string => (kind === "fraction" ? fractionText(fraction) : KIND_TEXT[kind]);

/** A settlement price with six significant digits, zeros kept, so two prices of one asset read alike (`62.1927`, `1,484.81`). */
export function priceFigure(price: number): string {
  const size = Math.abs(price);
  const decimals = size >= 1 ? Math.max(0, 5 - Math.floor(Math.log10(size))) : 6;
  return price.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** A span of time as a delay or a wait: `<1 s`, `12 s`, `4 min 5 s`, `9h 26m`, `2d 11h`. */
export function spanText(ms: number): string {
  if (ms < 1000) return "<1 s";
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
  return `${Math.floor(minutes / 1440)}d ${Math.floor((minutes % 1440) / 60)}h`;
}

/** `7 Dec`, with the year when it is not the year of the read. */
export function dayText(at: number, readAt: number | null): string {
  return readAt !== null && new Date(readAt).getUTCFullYear() !== new Date(at).getUTCFullYear() ? dayWithYear(at) : formatUtcDay(at);
}

/** How much earlier than the moment it was seen gone a result may have settled, in whole minutes rounded up. */
function uncertaintyText(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

/**
 * The instant of a result, two ways that never look alike. Of the data provider, to the second (`7 Dec 06:00:28`). Only
 * detected, to the minute and as a limit (`by 7 Dec 19:30`), with how much earlier it may have been under it.
 */
export function instantText(row: Hip4SettledRow, readAt: number | null): { main: string; sub: string | null } {
  if (row.settledAtSource === "provider") return { main: `${dayText(row.settledAt, readAt)} ${secondsText(row.settledAt)}`, sub: null };
  return { main: `by ${dayText(row.settledAt, readAt)} ${formatUtcClock(row.settledAt)}`, sub: `detected, up to ${uncertaintyText(row.uncertaintyMs)} earlier` };
}

export const closedText = (row: Hip4SettledRow, readAt: number | null): string | null => (row.closesAt === null ? null : closesText(row.closesAt, readAt));

/** A market with no title from any source is written by the number of its outcome. */
export const rowTitle = (row: Hip4SettledRow): string => row.title ?? `Outcome ${row.outcomeId}`;

/** Why a row has no delay: the reason in full and in two words. */
export function delayWhy(row: Hip4SettledRow): { reason: string; words: string } {
  if (row.settledAtSource === "detected") return { reason: "No delay: the instant of this result was only detected", words: "detected" };
  if (row.closesAt === null) return { reason: "No delay: no closing time is known for this market", words: "no close" };
  return { reason: "No delay: it settled before its closing time", words: "early" };
}

export const WHY = {
  price: { reason: "The source gives no settlement price with this result", words: "no detail" },
  closes: { reason: "No closing time is known for this market", words: "not given" },
  title: "No source gives a title for this outcome",
  noExactInstant: { reason: "No result of this group has both an instant given to the second and a closing time", words: "no delay" },
  noResult: { reason: "No result in this group", words: "no result" },
  notFollowed: { reason: "None of these days was followed whole, and no result of them is held", words: "not followed" },
} as const;

/** The names of a group of the breakdown; a result nothing gives a category or a deployer for is "Not known". */
export const UNKNOWN = "Not known";
export const categoryName = (category: Hip4SettledBreakdown["byCategory"][number]["category"]): string => (category === null ? UNKNOWN : categoryText(category));
export const deployerName = (deployer: string | null): string => (deployer === null ? UNKNOWN : deployerLabel(deployer));

/** What the two sorts directions are called, by what is sorted. */
export const directionText = (sort: Hip4SettledSort, dir: "asc" | "desc"): string =>
  sort === "delay" ? (dir === "desc" ? "Longest first" : "Shortest first") : dir === "desc" ? "Latest first" : "Earliest first";

/** `12 results`, `1 result`. */
export const resultsText = (count: number): string => `${formatCount(count)} ${count === 1 ? "result" : "results"}`;
