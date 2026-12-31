import type { HypePrice } from "@/services/hype";
import { medianOf } from "../shared/stats";

/* What the daily candles of HYPE say over time, all from the closes and the ranges the Price panel already reads. */

type Column = readonly (number | null)[];
/** From one close to the next, as a fraction. Null when either is missing. */
const changes = (closes: Column): Array<number | null> => closes.map((close, i) => (i === 0 || !close || !closes[i - 1] ? null : close / (closes[i - 1] as number) - 1));

/* ---- how far under its peak ---- */

/** A fall counts from this much under the highest close so far. */
export const FALL = -0.2;
export interface Fall {
  peakDay: string;
  peakUsd: number;
  lowDay: string;
  lowUsd: number;
  depth: number;
  /** The first close at the peak or over it again. Null while it is still under. */
  backDay: string | null;
  /** Days from the peak to that close, or to the last day. */
  days: number;
}
export interface Drawdown {
  days: string[];
  /** Each close against the highest one until then: 0 on a record day, negative after it. */
  under: Array<number | null>;
  falls: Fall[];
  now: number;
  deepest: { day: string; depth: number };
  /** Days closed within 5 % of the highest close so far, of the days known. */
  near: { days: number; of: number };
}
export function drawdown(price: HypePrice): Drawdown | null {
  const { days, hype } = price.closes;
  const falls: Fall[] = [];
  const under: Array<number | null> = [];
  let peak = { at: -1, usd: 0 };
  let open: { at: number; usd: number } | null = null;
  const close = (end: number, back: boolean) => {
    if (open && open.usd / peak.usd - 1 <= FALL) falls.push({ peakDay: days[peak.at], peakUsd: peak.usd, lowDay: days[open.at], lowUsd: open.usd, depth: open.usd / peak.usd - 1, backDay: back ? days[end] : null, days: end - peak.at });
    open = null;
  };
  hype.forEach((usd, i) => {
    if (usd === null) return under.push(null);
    if (usd >= peak.usd) {
      if (peak.at >= 0) close(i, true);
      peak = { at: i, usd };
    } else if (open === null || usd < open.usd) open = { at: i, usd };
    return under.push(usd / peak.usd - 1);
  });
  close(days.length - 1, false);
  const known = under.flatMap((value, i) => (value === null ? [] : [{ day: days[i], depth: value }]));
  if (known.length < 5) return null;
  return { days, under, falls, now: known[known.length - 1].depth, deepest: known.reduce((low, row) => (row.depth < low.depth ? row : low)), near: { days: known.filter((row) => row.depth >= -0.05).length, of: known.length } };
}

/* ---- month by month ---- */

export interface PriceMonth {
  /** "2026-12". */
  month: string;
  closeUsd: number;
  /** Last close of the month over the last one of the month before. Null for the first month. */
  change: number | null;
  btc: number | null;
  highUsd: number | null;
  lowUsd: number | null;
  volumeHype: number | null;
  days: number;
  of: number;
}
const some = (values: ReadonlyArray<number | null | undefined>) => values.filter((value): value is number => value != null);
export function priceMonths(price: HypePrice): PriceMonth[] {
  const { days, hype, btc } = price.closes;
  const groups = new Map<string, number[]>();
  days.forEach((day, i) => {
    if (hype[i] !== null) groups.set(day.slice(0, 7), [...(groups.get(day.slice(0, 7)) ?? []), i]);
  });
  let before: { hype: number; btc: number | null } | null = null;
  return [...groups].map(([month, at]) => {
    const last = at[at.length - 1];
    const close = { hype: hype[last] as number, btc: btc[last] };
    const [highs, lows, volumes] = [some(at.map((i) => price.candles?.high[i])), some(at.map((i) => price.candles?.low[i])), some(at.map((i) => price.candles?.volumeHype[i]))];
    const row: PriceMonth = {
      month,
      closeUsd: close.hype,
      change: before ? close.hype / before.hype - 1 : null,
      btc: before?.btc && close.btc ? close.btc / before.btc - 1 : null,
      highUsd: highs.length === at.length ? Math.max(...highs) : null,
      lowUsd: lows.length === at.length ? Math.min(...lows) : null,
      volumeHype: volumes.length === at.length ? volumes.reduce((sum, value) => sum + value, 0) : null,
      days: at.length,
      of: new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate(),
    };
    before = close;
    return row;
  });
}

/** The months that are over and have every close: the ones counted as up, best or worst. The month under way is none of them. */
export const wholeMonths = (months: readonly PriceMonth[]) => months.filter((row): row is PriceMonth & { change: number } => row.change !== null && row.days === row.of);
/** The folded line of the panel on a phone. Empty without a whole month. */
export function monthsUpText(months: readonly PriceMonth[]): string {
  const whole = wholeMonths(months);
  return whole.length > 0 ? `Up in ${whole.filter((row) => row.change > 0).length} of ${whole.length} whole months` : "";
}

/* ---- with BTC, and against it ---- */

export interface RollingLine {
  days: string[];
  hype: Array<number | null>;
  btc: Array<number | null>;
}
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** The window of the correlation: long enough for one day not to turn it. */
export const CORRELATION_DAYS = 60;
export interface Correlation {
  days: string[];
  values: Array<number | null>;
  now: number;
  highest: { day: string; value: number };
  lowest: { day: string; value: number };
}
/** The correlation of the daily changes of HYPE and BTC over the last 60 days, for each day that has them all. */
export function correlation(price: HypePrice, window = CORRELATION_DAYS): Correlation | null {
  const [hype, btc] = [changes(price.closes.hype), changes(price.closes.btc)];
  const all = price.closes.days.map((_, i) => {
    if (i < window) return null;
    const [h, b] = [some(hype.slice(i - window + 1, i + 1)), some(btc.slice(i - window + 1, i + 1))];
    if (h.length < window || b.length < window) return null;
    const [mh, mb] = [mean(h), mean(b)];
    const [spreadH, spreadB] = [Math.sqrt(mean(h.map((v) => (v - mh) ** 2))), Math.sqrt(mean(b.map((v) => (v - mb) ** 2)))];
    return spreadH > 0 && spreadB > 0 ? mean(h.map((v, k) => (v - mh) * (b[k] - mb))) / (spreadH * spreadB) : null;
  });
  const first = all.findIndex((value) => value !== null);
  if (first === -1) return null;
  const [days, values] = [price.closes.days.slice(first), all.slice(first)];
  const known = values.flatMap((value, i) => (value === null ? [] : [{ day: days[i], value }]));
  if (known.length < 5) return null;
  return { days, values, now: known[known.length - 1].value, highest: known.reduce((top, row) => (row.value > top.value ? row : top)), lowest: known.reduce((low, row) => (row.value < low.value ? row : low)) };
}

export const VOLATILITY_DAYS = 30;
export interface Volatility extends RollingLine {
  now: { hype: number; btc: number };
  /** Share of the days on which HYPE was the wilder of the two. */
  wilder: { days: number; of: number };
}
/** The spread of the daily changes over the last 30 days, brought to a year (times the square root of 365), for HYPE and BTC. */
export function volatility(price: HypePrice, window = VOLATILITY_DAYS): Volatility | null {
  const line = (closes: Column) => {
    const moves = changes(closes);
    return closes.map((_, i) => {
      if (i < window) return null;
      const known = some(moves.slice(i - window + 1, i + 1));
      if (known.length < window) return null;
      const middle = mean(known);
      return Math.sqrt(known.reduce((sum, value) => sum + (value - middle) ** 2, 0) / (window - 1)) * Math.sqrt(365);
    });
  };
  const [hype, btc] = [line(price.closes.hype), line(price.closes.btc)];
  const first = hype.findIndex((value) => value !== null);
  if (first === -1) return null;
  const both = hype.flatMap((value, i) => (value !== null && btc[i] !== null ? [{ hype: value, btc: btc[i] as number }] : []));
  if (both.length < 5) return null;
  return { days: price.closes.days.slice(first), hype: hype.slice(first), btc: btc.slice(first), now: both[both.length - 1], wilder: { days: both.filter((row) => row.hype > row.btc).length, of: both.length } };
}

/* ---- the range of a day, and what it trades ---- */

/** The classes of the day range, as fractions; the last one is open. */
const RANGE_STEPS = [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2] as const;
export interface DayRanges {
  classes: Array<{ from: number; to: number | null; days: number }>;
  days: number;
  median: number;
  widest: { day: string; range: number };
  over10: number;
}
/** How many of the last `last` days moved by how much from their lowest price to their highest. */
export function dayRanges(price: HypePrice, last = 365): DayRanges | null {
  const { candles } = price;
  if (!candles) return null;
  const ranges = price.closes.days
    .flatMap((day, i) => {
      const [high, low] = [candles.high[i], candles.low[i]];
      return high && low ? [{ day, range: high / low - 1 }] : [];
    })
    .slice(-last);
  if (ranges.length < 30) return null;
  return {
    classes: RANGE_STEPS.map((from, i) => {
      const to = RANGE_STEPS[i + 1] ?? null;
      return { from, to, days: ranges.filter((row) => row.range >= from && (to === null || row.range < to)).length };
    }),
    days: ranges.length,
    median: medianOf(ranges.map((row) => row.range)) ?? 0,
    widest: ranges.reduce((top, row) => (row.range > top.range ? row : top)),
    over10: ranges.filter((row) => row.range >= 0.1).length,
  };
}

export interface PriceDay {
  day: string;
  closeUsd: number | null;
  change: number | null;
  btc: number | null;
  highUsd: number | null;
  lowUsd: number | null;
  volumeHype: number | null;
}
/** Every day as a row, oldest first. */
export function priceDays(price: HypePrice): PriceDay[] {
  const { days, hype, btc } = price.closes;
  const [moves, btcMoves] = [changes(hype), changes(btc)];
  return days.map((day, i) => ({ day, closeUsd: hype[i], change: moves[i], btc: btcMoves[i], highUsd: price.candles?.high[i] ?? null, lowUsd: price.candles?.low[i] ?? null, volumeHype: price.candles?.volumeHype[i] ?? null }));
}
