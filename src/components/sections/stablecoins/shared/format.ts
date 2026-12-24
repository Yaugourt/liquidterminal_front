import { formatReadTime, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { CountedSymbol, DepthBand, HistoryRange, HistoryWindowId } from "@/services/stable";

/*
 * The one way each kind of figure of the Stablecoins section is written, on the Screen and in the Report alike. An absent
 * value gives an empty string: the caller draws `NoData` with the reason.
 */

/** Dollars, compact. An amount under one dollar is never "$0". */
export function usdText(n: number | null | undefined): string {
  if (n != null && n > 0 && n < 1) return "<$1";
  return formatUsdFigure(n);
}
export const signedUsdText = (n: number | null | undefined) => formatUsdFigure(n, { signed: true });
/** To the cent: a payment, a transfer. */
export const exactText = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? "" : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const exactUsdText = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? "" : `${n < 0 ? "-" : ""}$${exactText(Math.abs(n))}`);
export const countText = (n: number | null | undefined) => formatCount(n);
export const signedCountText = (n: number) => `${n > 0 ? "+" : ""}${formatCount(n)}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${formatCount(n)} ${n === 1 ? one : many}`;
/** Units of a stablecoin, compact and without a dollar sign: "6.43M", "100.00B". */
export const unitsText = (n: number | null | undefined) => (n == null ? "" : usdText(n).replace("$", ""));

/** A share (a fraction): one decimal from 10 %, two under; what rounds to nothing or to the whole says so. */
export function shareText(fraction: number | null | undefined): string {
  if (fraction == null || !Number.isFinite(fraction)) return "";
  const abs = Math.abs(fraction);
  if (abs === 0) return "0%";
  if (abs < 0.0001) return "<0.01%";
  if (abs === 1) return "100%";
  // Close to the whole, one decimal would hide what is left: 99.80 %, 99.95 %.
  if (abs < 1 && abs >= 0.99995) return ">99.99%";
  return formatPct(fraction, { decimals: abs >= 0.1 && !(abs >= 0.99 && abs < 1) ? 1 : 2, fallback: "" });
}
/** A round size (an order, a threshold): "$100K", "$1M", "$1,000". */
export const sizeText = (n: number) => (n >= 10_000 ? usdText(n).replace(/\.0+(?=[KMB]$)/, "") : `$${formatCount(n)}`);

/** A change, signed: "-18.3%", "+314%". */
export function changeText(fraction: number | null | undefined): string {
  if (fraction == null || !Number.isFinite(fraction)) return "";
  const abs = Math.abs(fraction);
  if (abs === 0) return "0%";
  if (abs < 0.0001) return fraction < 0 ? "-<0.01%" : "+<0.01%";
  if (abs >= 10) return `${fraction < 0 ? "-" : "+"}${formatCount(Math.round(abs * 100))}%`;
  return formatPct(fraction, { decimals: abs >= 0.01 ? 1 : 2, signed: true, fallback: "" });
}

/* ---- prices and books ---- */

/** A price near one dollar: at least four decimals, never rounded away from what was read. */
export function priceText(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "";
  const [whole, decimals] = n.toFixed(6).split(".");
  return `${whole}.${decimals.replace(/0+$/, "").padEnd(4, "0")}`;
}
/** A gap to one dollar, signed: "-8.1 bp". */
export const gapText = (bp: number | null | undefined, unit = true) => (bp == null ? "" : `${bp > 0 ? "+" : ""}${roundBp(bp)}${unit ? " bp" : ""}`);
/** The same gap as a sentence says it: "8.0 bp under one dollar", "at one dollar". */
export function gapWords(bp: number): string {
  const size = roundBp(bp).replace("-", "");
  return size === "0.0" ? "at one dollar" : `${size} bp ${bp < 0 ? "under" : "over"} one dollar`;
}
const roundBp = (bp: number) => {
  const text = (Math.round((bp + Number.EPSILON * Math.sign(bp)) * 10) / 10).toFixed(1);
  return text === "-0.0" ? "0.0" : text;
};
/** The cost of an order in basis points: two decimals under one, and a bound when it is out of scale. */
export const costText = (bp: number | null | undefined) => (bp == null ? "" : bp >= 1000 ? ">1,000" : bp > 0 && bp < 1 ? bp.toFixed(2) : bp.toFixed(1));
/** The dollars of a side of a book; a floor (the 20 levels read stop inside the band) carries its "≥". */
export const depthText = (band: DepthBand) => `${band.floor ? "≥" : ""}${usdText(band.usd)}`;
export const REQUIREMENT: Record<DepthBand["requirement"], string> = { met: "met", below: "below", notDecided: "not decided" };

/* ---- windows ---- */

export const RANGE_LABEL: Record<HistoryRange, string> = { "7d": "7d", "14d": "14d", "30d": "30d", "90d": "90d", all: "All" };
export const RANGE_WORDS: Record<HistoryRange, string> = { "7d": "7 days", "14d": "14 days", "30d": "30 days", "90d": "90 days", all: "every day" };
export const RANGE_OPTIONS = (["7d", "14d", "30d", "90d", "all"] as const).map((value) => ({ value, label: RANGE_LABEL[value] }));
export type LongWindow = Exclude<HistoryWindowId, "d30">;
export const WINDOW_LABEL: Record<HistoryWindowId, string> = { d30: "30d", d90: "90d", y1: "1y", all: "All" };
export const WINDOW_WORDS: Record<HistoryWindowId, string> = { d30: "30 days", d90: "90 days", y1: "1 year", all: "since the first reading" };
export const WINDOW_OPTIONS = (["d90", "y1", "all"] as const).map((value) => ({ value, label: WINDOW_LABEL[value] }));
export const symbolOptions = <S extends CountedSymbol>(symbols: readonly S[]) => symbols.map((value) => ({ value, label: value }));

/* ---- days, ages and read times, always UTC ---- */

export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;
/** 00:00 UTC of a `YYYY-MM-DD` day. */
export const dayMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const dayText = (ms: number) => formatUtcDay(ms);
export const clockText = (ms: number) => formatUtcClock(ms);
/** "22 Sep 2026": a day that may be of another year than the one read. */
export const dayYearText = (ms: number) => `${formatUtcDay(ms)} ${new Date(ms).getUTCFullYear()}`;
/** The day of an event, with its year when it is not the year of the reading. */
export const eventDayText = (ms: number, readAt: number | null) => (readAt !== null && new Date(ms).getUTCFullYear() === new Date(readAt).getUTCFullYear() ? dayText(ms) : dayYearText(ms));
/** A point of a series: "21 Dec 23:41 UTC", "16 Jul 2025 21:38 UTC" when it is of another year than the reading. */
export const pointText = (ms: number, readAt: number | null) => `${eventDayText(ms, readAt)} ${clockText(ms)} UTC`;
/** "21 Dec 23:41 UTC". */
export const stampText = (ms: number) => formatReadTime(ms, "stamp");
/** "22 Dec 13:00 to 23 Dec 13:00 UTC". */
export const spanText = (from: number, to: number) => `${dayText(from)} ${clockText(from)} to ${dayText(to)} ${clockText(to)} UTC`;

/** "read 21 Dec 23:37 UTC", or "read 21 Dec 23:37 UTC to 21 Dec 23:41 UTC" when the inputs differ by a minute or more. */
export function readSpanText(readAt: number | null, readTo: number | null): string {
  if (readAt === null) return "read time not known";
  const from = stampText(readAt);
  const to = readTo === null ? from : stampText(readTo);
  return from === to ? `read ${from}` : `read ${from} to ${to}`;
}

/* ---- axes ---- */

/** Writes the marks of an axis in one unit, with as many decimals as their step needs: two marks never print the same amount. */
export function amountAxis(ticks: readonly number[], sign: "$" | "" = "$"): (value: number) => string {
  const most = Math.max(...ticks.map(Math.abs), 0);
  const [unit, suffix] = most >= 1e9 ? [1e9, "B"] : most >= 1e6 ? [1e6, "M"] : most >= 1e3 ? [1e3, "K"] : [1, ""];
  const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) / unit : 1;
  let decimals = 0;
  while (decimals < 6 && Math.abs(step * 10 ** decimals - Math.round(step * 10 ** decimals)) > 1e-6) decimals++;
  return (value) => {
    const scaled = Math.abs(value) / unit;
    if (scaled === 0) return `${sign}0`;
    return `${value < 0 ? "-" : ""}${sign}${scaled.toFixed(decimals)}${suffix}`;
  };
}
