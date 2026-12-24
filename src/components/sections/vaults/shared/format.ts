import { formatReadTime, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMarketPrice, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { HistoryWindow, VaultWindow } from "@/services/vaults";

/*
 * The one way each kind of figure of the Vaults section is written, on the Screen and in the Report alike. An absent value
 * gives an empty string: the caller draws `NoData` with the reason.
 */

export const usdText = (n: number | null | undefined) => formatUsdFigure(n);
export const signedUsdText = (n: number | null | undefined) => formatUsdFigure(n, { signed: true });
export const countText = (n: number | null | undefined) => formatCount(n);
export const priceText = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? "" : formatMarketPrice(n));
export const plural = (n: number, one: string, many = `${one}s`) => `${formatCount(n)} ${n === 1 ? one : many}`;

/** A share (a fraction): one decimal from 10 %, two under; what rounds to nothing or to the whole says so. */
export function shareText(fraction: number | null | undefined): string {
  if (fraction == null || !Number.isFinite(fraction)) return "";
  const abs = Math.abs(fraction);
  if (abs === 0) return "0%";
  if (abs < 0.0001) return "<0.01%";
  if (abs === 1) return "100%";
  if (abs < 1 && abs >= 0.9995) return ">99.9%";
  return formatPct(fraction, { decimals: abs >= 0.1 ? 1 : 2, fallback: "" });
}
/** A return, signed; `compact` is the one decimal of a table. */
export const returnText = (fraction: number | null | undefined, compact = false) => {
  const size = Math.abs(fraction ?? 0);
  if (fraction === 0) return "0%";
  // Too small for the decimals written, a loss would read "+0.0%": two decimals, then a bound that keeps the sign.
  if (size > 0 && size < 0.00005) return (fraction ?? 0) < 0 ? "-<0.01%" : "+<0.01%";
  return formatPct(fraction, { decimals: size >= 0.1 || (compact && size >= 0.0005) ? 1 : 2, signed: true, fallback: "" });
};

/* ---- windows ---- */

export const WINDOW_LABEL: Record<HistoryWindow, string> = { day: "24h", week: "7d", month: "30d", allTime: "All" };
export const WINDOW_WORDS: Record<VaultWindow, string> = { day: "24 hours", week: "7 days", month: "30 days" };
export const WINDOW_OPTIONS = (["day", "week", "month"] as const).map((value) => ({ value, label: WINDOW_LABEL[value] }));
export const HISTORY_OPTIONS = (["day", "week", "month", "allTime"] as const).map((value) => ({ value, label: WINDOW_LABEL[value] }));

/* ---- days, ages and read times, always UTC ---- */

export const DAY_MS = 86_400_000;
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

/** "read 21 Dec 23:37 UTC", or "read 21 Dec 23:37 UTC to 21 Dec 23:41 UTC" when the inputs differ by a minute or more. */
export function readSpanText(readAt: number | null, readTo: number | null): string {
  if (readAt === null) return "read time not known";
  const from = stampText(readAt);
  const to = readTo === null ? from : stampText(readTo);
  return from === to ? `read ${from}` : `read ${from} to ${to}`;
}

/** An age in days as the tables write it: "13d", "1.9y". */
export function daysText(days: number | null | undefined): string {
  if (days == null || !Number.isFinite(days)) return "";
  return days < 365 ? `${Math.floor(days)}d` : `${(days / 365.25).toFixed(1)}y`;
}
export const ageText = (createdAt: number | null, at: number | null) => (createdAt === null || at === null ? "" : daysText(Math.max(0, at - createdAt) / DAY_MS));

/* ---- axes ---- */

/**
 * Writes the marks of a dollar axis in one unit, with as many decimals as their step needs: two marks never print the same
 * amount.
 */
export function usdAxis(ticks: readonly number[]): (value: number) => string {
  const most = Math.max(...ticks.map(Math.abs), 0);
  const [unit, suffix] = most >= 1e9 ? [1e9, "B"] : most >= 1e6 ? [1e6, "M"] : most >= 1e3 ? [1e3, "K"] : [1, ""];
  const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) / unit : 1;
  const decimals = step > 0 ? Math.min(6, Math.max(0, -Math.floor(Math.log10(step) + 1e-9))) : 0;
  return (value) => {
    const scaled = Math.abs(value) / unit;
    if (scaled === 0) return "$0";
    return `${value < 0 ? "-" : ""}$${scaled.toFixed(decimals)}${suffix}`;
  };
}
