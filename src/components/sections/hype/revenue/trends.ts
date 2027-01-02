import type { IncomeOrigin, RevenueDaily } from "@/services/hype";
import { dayYearText, monthYearText, plural, usdText } from "../shared/format";
import { originNames } from "../shared/labels";
import { medianOf } from "../shared/stats";

/*
 * What the days of income say over time, all from the daily series the page already reads. Every figure leaves the reserve
 * payments out: one of them can weigh more than two weeks of fees. A day not read in full is in none of them.
 */

export interface IncomeReading {
  day: string;
  usd: number;
  /** The day's range of BTC, highest less lowest price over the lowest. Null without its candle. */
  range: number | null;
}
/** Every day of the income with a figure, oldest first. */
export const incomeReadings = (daily: RevenueDaily): IncomeReading[] =>
  daily.days.flatMap((day, i) => {
    const usd = daily.totalExcludingReserve[i];
    return usd === null ? [] : [{ day, usd, range: daily.btcRange?.[i] ?? null }];
  });

/* ---- why a panel has nothing to draw ---- */

/** Of these origins, those the answer has no day of: never read, which is not the same as nothing brought in. */
const neverRead = (daily: RevenueDaily, origins: readonly IncomeOrigin[]) => origins.filter((origin) => daily.usd[origin].every((usd) => usd === null) && daily.incompleteDays.some((row) => row.missing.includes(origin)));
const neverReadText = (origins: readonly IncomeOrigin[]) => `${originNames(origins)} ${origins.length === 1 && origins[0] === "reserve" ? "was" : "were"} never read`;
const known = (count: number) => `${count === 1 ? "1 is" : `${count} are`} known`;

/** Why no day has a figure: the origins never read, by name. Null when at least one day has all of them. */
export function noWholeDayText(daily: RevenueDaily): string | null {
  if (daily.totalExcludingReserve.some((usd) => usd !== null)) return null;
  const never = neverRead(daily, Object.keys(daily.usd) as IncomeOrigin[]);
  return never.length > 0 ? `No day has its whole income: ${neverReadText(never)}` : "No day has all its origins";
}
/** What an empty panel says: no day at all has its whole income, or how many it needs and how many there are. */
export const whyNoTwoYears = (daily: RevenueDaily) => noWholeDayText(daily) ?? `Two years of whole days are needed, the first known is ${dayYearText(incomeReadings(daily)[0].day)}`;
export const whyNoWeekdays = (daily: RevenueDaily) => noWholeDayText(daily) ?? `Five of each day of the week are needed, ${plural(incomeReadings(daily).length, "whole day")} known`;
export function whyNoWildDays(daily: RevenueDaily): string {
  const none = noWholeDayText(daily);
  if (none) return none;
  const both = incomeReadings(daily).slice(-YEAR).filter((row) => row.range !== null && row.range > 0 && row.usd > 0).length;
  return both === 0 ? "The highest and lowest prices of BTC were not read" : `${3 * THIRD_NEEDS} days with an income and a range of BTC are needed, ${known(both)}`;
}
export function whyNoIncomeInHype(daily: RevenueDaily): string {
  const none = noWholeDayText(daily);
  if (none) return none;
  const closed = daily.totalExcludingReserve.some((usd, i) => usd !== null && (daily.closeUsd[i] ?? 0) > 0);
  return closed ? "Under 20 of the last 30 days have their whole income and a close" : "The closes of HYPE were not read";
}

/* ---- does it earn more when BTC is wild? ---- */

const YEAR = 365;
/** A third of the days needs this many to have a median worth reading. */
const THIRD_NEEDS = 10;
export interface WildThird {
  days: number;
  /** Lowest and highest BTC range of its days. */
  from: number;
  to: number;
  medianUsd: number;
}
export interface WildDays {
  dots: Array<IncomeReading & { range: number }>;
  calm: WildThird;
  middle: WildThird;
  wild: WildThird;
  /** Days with an income whose BTC range is not known. */
  notKnown: number;
}
/** The days of the last year cut in three by the BTC range, with the median income of each third. */
export function wildDays(daily: RevenueDaily, days = YEAR): WildDays | null {
  const all = incomeReadings(daily).slice(-days);
  const dots = all.filter((row): row is IncomeReading & { range: number } => row.range !== null && row.range > 0 && row.usd > 0);
  const size = Math.floor(dots.length / 3);
  if (size < THIRD_NEEDS) return null;
  const sorted = [...dots].sort((a, b) => a.range - b.range);
  const third = (rows: typeof dots): WildThird => ({ days: rows.length, from: rows[0].range, to: rows[rows.length - 1].range, medianUsd: medianOf(rows.map((row) => row.usd)) ?? 0 });
  return { dots, calm: third(sorted.slice(0, size)), middle: third(sorted.slice(size, -size)), wild: third(sorted.slice(-size)), notKnown: all.length - dots.length };
}

/* ---- this year against the one before ---- */

export interface TwoYears {
  /** The days of the last year, and for each the running total since its start. Null on a day not read: the total goes on without it. */
  days: string[];
  last: Array<number | null>;
  before: Array<number | null>;
  /** The day a year (365 days) before each of `days`. */
  beforeDays: string[];
  lastTotal: number;
  beforeTotal: number;
  notRead: number;
}
/** The running total of the last 365 days and of the 365 before them. Null when the two years are not both known. */
export function twoYears(daily: RevenueDaily): TwoYears | null {
  const first = daily.totalExcludingReserve.findIndex((usd) => usd !== null);
  if (first === -1 || daily.days.length - first < 2 * YEAR) return null;
  const run = (from: number) => {
    let total = 0;
    let gaps = 0;
    const values = daily.totalExcludingReserve.slice(from, from + YEAR).map((usd) => {
      if (usd === null) {
        gaps += 1;
        return null;
      }
      total += usd;
      return total;
    });
    return { values, total, gaps };
  };
  const at = daily.days.length - YEAR;
  const [last, before] = [run(at), run(at - YEAR)];
  return { days: daily.days.slice(at), last: last.values, before: before.values, beforeDays: daily.days.slice(at - YEAR, at), lastTotal: last.total, beforeTotal: before.total, notRead: last.gaps + before.gaps };
}

/* ---- by month ---- */

export interface IncomeMonth {
  /** "2026-12". */
  month: string;
  usd: number;
  reserveUsd: number;
  estimatedUsd: number;
  days: number;
  /** Days the calendar month has. */
  of: number;
  /** Per day read, so a month cut short compares with a whole one. */
  perDayUsd: number;
  /** The average day against the one of the month before. Null for the first month. */
  change: number | null;
}
/** Each calendar month of the income, oldest first. A month with fewer days read than it has is said to be so by the caller. */
export function incomeMonths(daily: RevenueDaily): IncomeMonth[] {
  const months = new Map<string, IncomeMonth>();
  daily.days.forEach((day, i) => {
    const usd = daily.totalExcludingReserve[i];
    if (usd === null) return;
    const key = day.slice(0, 7);
    const [year, month] = [Number(key.slice(0, 4)), Number(key.slice(5))];
    const row = months.get(key) ?? { month: key, usd: 0, reserveUsd: 0, estimatedUsd: 0, days: 0, of: new Date(Date.UTC(year, month, 0)).getUTCDate(), perDayUsd: 0, change: null };
    row.usd += usd;
    row.reserveUsd += daily.usd.reserve[i] ?? 0;
    row.estimatedUsd += daily.estimated[i] ?? 0;
    row.days += 1;
    months.set(key, row);
  });
  let before: number | null = null;
  return [...months.values()].map((row) => {
    const perDayUsd = row.usd / row.days;
    const change = before ? perDayUsd / before - 1 : null;
    before = perDayUsd;
    return { ...row, perDayUsd, change };
  });
}

export const monthText = (month: string) => monthYearText(`${month}-01`);
/** The months that lack days, at either end or in between, each named: "Nov 2024 (13 of 30 days)". Empty when all are whole. */
export const partMonthsText = (months: readonly IncomeMonth[]) => months.filter((row) => row.days < row.of).map((row) => `${monthText(row.month)} (${row.days} of ${row.of} days)`).join(", ");
/** The folded line of the panel on a phone: the last month, said to be so far while it lacks days. */
export function lastMonthText(months: readonly IncomeMonth[]): string {
  const last = months.at(-1);
  return last ? `${monthText(last.month)}${last.days < last.of ? ", so far" : ""}: ${usdText(last.usd)}` : "";
}

/* ---- the sources that came after the fees ---- */

const NEW_SOURCES = ["hip3", "priority", "hip4"] as const;
export type NewSource = (typeof NEW_SOURCES)[number];
export interface SourceStart {
  id: NewSource;
  firstDay: string;
  /** What it brought in since its first day, day after day. Null on a day not read. */
  running: Array<number | null>;
  totalUsd: number;
}
/** The newer sources the answer has no day of. */
export const newSourcesNotRead = (daily: RevenueDaily) => neverRead(daily, NEW_SOURCES);
/** A source needs this many days to be compared. */
export const SOURCE_NEEDS = 5;
export function whyNoNewSources(daily: RevenueDaily): string {
  const never = newSourcesNotRead(daily);
  const read = NEW_SOURCES.length - never.length;
  const text = neverReadText(never);
  if (read === 0) return `${text[0].toUpperCase()}${text.slice(1)}`;
  const young = sourceStarts(daily).length > 0 ? `No newer source has ${SOURCE_NEEDS} days yet` : "No newer source has brought anything in yet";
  return never.length > 0 ? `${young}; ${text}` : young;
}

/** The running total of each newer source from its own first day, so that sources of different ages compare at the same age. */
export function sourceStarts(daily: RevenueDaily): SourceStart[] {
  return NEW_SOURCES.flatMap((id) => {
    const values = daily.usd[id];
    const first = values.findIndex((usd) => usd !== null && usd > 0);
    if (first === -1) return [];
    let total = 0;
    const running = values.slice(first).map((usd) => (usd === null ? null : (total += usd)));
    return [{ id, firstDay: daily.days[first], running, totalUsd: total }];
  });
}

export interface SourceAtAge {
  source: SourceStart;
  /** What it had brought in when it was as old as the youngest one compared. */
  usd: number;
}
/** The sources at the same age, that of the youngest with enough days, the one that had brought in the most first. Their totals do not compare: one can be years older than another. */
export function atSameAge(starts: readonly SourceStart[]): { age: number; rows: SourceAtAge[] } | null {
  const old = starts.filter((source) => source.running.length >= SOURCE_NEEDS);
  if (old.length === 0) return null;
  const age = Math.min(...old.map((source) => source.running.length));
  // A day not read leaves the total where it was.
  const rows = old.map((source) => ({ source, usd: source.running.slice(0, age).reduce<number>((last, usd) => usd ?? last, 0) }));
  return { age, rows: rows.sort((a, b) => b.usd - a.usd) };
}
