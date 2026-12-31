import { formatReadTime, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Scope, ThresholdKey, ValidatorStatus, WindowId } from "@/services/validators";

/*
 * The one way each kind of figure of the Validators section is written, on the Screen and in the Report alike. An absent
 * value gives an empty string: the caller draws `NoData` with the reason.
 */

/** HYPE, compact and without its unit: "54.14M", "92.3K", "2,995", "<1". What is not zero is never "0". */
export function hypeText(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs === 0) return "0";
  if (abs < 1) return n < 0 ? "-<1" : "<1";
  if (abs >= 999_995_000) return `${sign}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 999_950) return `${sign}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 9_999.5) return `${sign}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${formatCount(Math.round(abs))}`;
}
const TWO_FIGURES = new Intl.NumberFormat("en-US", { notation: "compact", maximumSignificantDigits: 2 });
/** The bound of a step, on two figures: 1.3, 13, 1.3K, 10K. A mark of a scale, never a reading. */
export const roundHypeText = (n: number) => TWO_FIGURES.format(n);
export const signedHypeText = (n: number | null | undefined) => (n != null && n > 0 ? `+${hypeText(n)}` : hypeText(n));
/** The amount with its unit, as a sentence says it. */
export const hypeWords = (n: number) => `${hypeText(n)} HYPE`;
export const countText = (n: number | null | undefined) => formatCount(n);
export const plural = (n: number, one: string, many = `${one}s`) => `${formatCount(n)} ${n === 1 ? one : many}`;

/** A share, a rate, a commission or an uptime (a fraction), two decimals; "100%" and "0%" only for the whole and for nothing. */
export function pctText(fraction: number | null | undefined): string {
  if (fraction == null || !Number.isFinite(fraction)) return "";
  const abs = Math.abs(fraction);
  if (abs === 0) return "0%";
  if (abs < 0.00005) return "<0.01%";
  if (Math.abs(abs - 1) < 1e-9) return "100%";
  if (abs < 1 && abs >= 0.99995) return ">99.99%";
  return `${fraction < 0 ? "-" : ""}${(abs * 100).toFixed(2)}%`;
}
/** A round rate of a documentation: "40%". */
export const roundPctText = (fraction: number) => `${Number((fraction * 100).toFixed(2))}%`;
/** Between two rates that may print the same. */
export function rangeText(low: number, high: number): string {
  const [a, b] = [pctText(low), pctText(high)];
  return a === b ? a : `${a} to ${b}`;
}
/** A gap of commission against the median, in words: "same as", "1.00 point under", "2.00 points over". */
export function againstMedianText(gap: number): string {
  const points = (Math.abs(gap) * 100).toFixed(2);
  return points === "0.00" ? "same" : `${points} ${points === "1.00" ? "point" : "points"} ${gap < 0 ? "under" : "over"}`;
}

/* ---- words ---- */

export const STATUS_LABEL: Record<ValidatorStatus, string> = { active: "Active", jailed: "Jailed", inactive: "Inactive" };
export const WINDOW_LABEL: Record<WindowId, string> = { day: "24h", week: "7d", month: "30d" };
export const WINDOW_WORDS: Record<WindowId, string> = { day: "24 hours", week: "7 days", month: "30 days" };
export const WINDOW_OPTIONS = (["day", "week", "month"] as const).map((value) => ({ value, label: WINDOW_LABEL[value] }));
export const THRESHOLD_LABEL: Record<ThresholdKey, string> = { third: "1/3", half: "half", twoThirds: "2/3" };
export const THRESHOLD_WORDS: Record<ThresholdKey, string> = { third: "one third", half: "half", twoThirds: "two thirds" };
export const JAILED_NOTE = "Jailed: voted out of the active group by its peers, it earns nothing meanwhile. Jailing is not slashing";
export const INACTIVE_NOTE = "Inactive: outside the active group and not jailed";

/** "100 addresses", or "60 of the 100 addresses" while some are not read yet. */
export const scopeText = (scope: Scope) => (scope.read < scope.addresses ? `${countText(scope.read)} of the ${countText(scope.addresses)} addresses` : plural(scope.addresses, "address", "addresses"));
/** Which addresses these are, with the date of the list. */
export const scopeLine = (scope: Scope) => `The ${countText(scope.addresses)} largest stakers on ${dayText(scope.listedAt)}${scope.read < scope.addresses ? `, ${countText(scope.read)} read so far` : ""}`;
export const newcomerText = (scope: Scope) => `An address that became large after ${dayText(scope.listedAt)} is not among them`;

/* ---- days and read times, always UTC ---- */

export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;
export const dayText = (ms: number) => formatUtcDay(ms);
/** The day, with its year when it is not the year of `other`: "24 Dec 2025". */
export const dayIn = (ms: number, other: number) => (new Date(ms).getUTCFullYear() === new Date(other).getUTCFullYear() ? dayText(ms) : `${dayText(ms)} ${new Date(ms).getUTCFullYear()}`);
export const clockText = (ms: number) => formatUtcClock(ms);
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** "Sat 26 Dec". */
export const weekdayText = (ms: number) => `${WEEKDAY[new Date(ms).getUTCDay()]} ${dayText(ms)}`;
/** "21 Dec 23:41", the zone in the heading. */
export const momentText = (ms: number) => `${dayText(ms)} ${clockText(ms)}`;
/** "21 Dec 23:41 UTC". */
export const stampText = (ms: number) => formatReadTime(ms, "stamp");
/** "22 Dec 13:00 to 23 Dec 13:00 UTC". */
export const spanText = (from: number, to: number) => `${momentText(from)} to ${momentText(to)} UTC`;

/** "read 21 Dec 23:37 UTC", or "read 21 Dec 23:37 UTC to 21 Dec 23:41 UTC" when the inputs differ by a minute or more. */
export function readSpanText(readAt: number | null, readTo: number | null): string {
  if (readAt === null) return "read time not known";
  const from = stampText(readAt);
  const to = readTo === null ? from : stampText(readTo);
  return from === to ? `read ${from}` : `read ${from} to ${to}`;
}

/* ---- axes ---- */

/** Writes the marks of an axis in one unit, with as many decimals as their step needs: two marks never print the same amount. */
export function amountAxis(ticks: readonly number[]): (value: number) => string {
  const most = Math.max(...ticks.map(Math.abs), 0);
  const [unit, suffix] = most >= 1e9 ? [1e9, "B"] : most >= 1e6 ? [1e6, "M"] : most >= 1e3 ? [1e3, "K"] : [1, ""];
  const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) / unit : 1;
  let decimals = 0;
  while (decimals < 6 && Math.abs(step * 10 ** decimals - Math.round(step * 10 ** decimals)) > 1e-6) decimals++;
  return (value) => {
    const scaled = Math.abs(value) / unit;
    if (scaled === 0) return "0";
    return `${value < 0 ? "-" : ""}${scaled.toFixed(decimals)}${suffix}`;
  };
}
