import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactHype, formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";

/*
 * The one way each kind of figure of the HYPE section is written, on the Screen and in the Report alike: a figure never
 * changes precision from one view to the other. An absent value gives an empty string: the caller draws `NoData`.
 */

export const usdText = (n: number | null | undefined) => formatUsdFigure(n);
export const signedUsdText = (n: number | null | undefined) => formatUsdFigure(n, { signed: true });
export const countText = (n: number | null | undefined) => formatCount(n);

/** HYPE: two decimals under a thousand and from a million, whole under ten thousand, compact in between. */
export function hypeText(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "";
  const abs = Math.abs(n);
  if (abs >= 999_950) return compactHype(n, { decimals: 2 });
  if (abs >= 10_000) return compactHype(n, { decimals: abs >= 100_000 ? 0 : 1 });
  if (abs >= 1000) return formatCount(n);
  return n.toFixed(abs === 0 ? 0 : 2);
}

/** A price of HYPE in dollars, to the cent. The factor makes a half cent round up: 97.195 is stored a hair under. */
export const priceText = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? "" : `$${(n * (1 + 1e-12)).toFixed(2)}`);

/** A share (a fraction): one decimal from 10 %, two under; what rounds to nothing or to the whole says so. */
export function shareText(fraction: number | null | undefined): string {
  if (fraction == null || !Number.isFinite(fraction)) return "";
  const abs = Math.abs(fraction);
  if (abs === 0) return "0%";
  if (abs < 0.0001) return "<0.01%";
  if (abs < 1 && abs >= 0.9995) return ">99.9%";
  return formatPct(fraction, { decimals: abs >= 0.1 ? 1 : 2, fallback: "" });
}
export const changeText = (fraction: number | null | undefined) => formatPct(fraction, { decimals: Math.abs(fraction ?? 0) >= 0.1 ? 1 : 2, signed: true, fallback: "" });

/* ---- days and read times, always UTC ---- */

export const DAY_MS = 86_400_000;
export const dayMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const dayText = (day: string | number) => formatUtcDay(day);
/** "Dec 2026": the mark of a day on an axis longer than a year. */
export const monthYearText = (day: string) => dayYearText(day).replace(/^\d+ /, "");
/** "22 Sep 2026": a day that may be of another year than the one read. */
export const dayYearText = (day: string | number) => `${formatUtcDay(day)} ${new Date(typeof day === "string" ? dayMs(day) : day).getUTCFullYear()}`;
export const stampText = (ms: number) => formatReadTime(ms, "stamp");
/** Every UTC day from `from` to `to`, both included. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let ms = dayMs(from); ms <= dayMs(to); ms += DAY_MS) out.push(dayKey(ms));
  return out;
}

/** "read 7 Dec 02:42 UTC", or "read 7 Dec 02:42 UTC to 22 Dec 10:18 UTC" when the inputs differ by a minute or more. */
export function readSpanText(readAt: number | null, readTo: number | null): string {
  if (readAt === null) return "read time not known";
  const from = stampText(readAt);
  const to = readTo === null ? from : stampText(readTo);
  return from === to ? `read ${from}` : `read ${from} to ${to}`;
}

/** A pause or a gap: "126 ms", "4 h 07 min". */
export function gapText(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  const minutes = Math.round(ms / 60_000);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${formatCount(n)} ${n === 1 ? one : many}`;
