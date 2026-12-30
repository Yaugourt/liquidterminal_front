import type { PfDay, PfPayer } from "@/services/priority-fees";
import { quantile } from "./model";

/*
 * The charts of the Priority fees Overview drawn from the daily block and the rankings of the payers. Pure: no clock, no
 * I/O. The running day is in none of them, and a day the source did not count is a hole, never a zero.
 */

const DAY_MS = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/* ---- what a fill pays ---- */

/** The days the middle line looks back on, that day included, and the fewest of them that must have a value. */
export const COST_WINDOW = 7;
const COST_WINDOW_NEEDS = 4;
/** Days with a value in each of the two medians compared: four weeks, so that each weekday counts the same. */
export const COST_DAYS = 28;
/** Under this many days with a value there is no line to read. */
const COST_NEEDS = 5;

export interface CostDay {
  day: string;
  /** The HYPE of the day over the fills that paid, and that in dollars at the close of HYPE that day. Null when not known. */
  hype: number | null;
  usd: number | null;
  /** The middle of the last `COST_WINDOW` days. */
  middleHype: number | null;
  middleUsd: number | null;
}
export type CostUnit = "usd" | "hype";
export interface CostSummary {
  days: number;
  latest: number;
  /** The same number of days just before; null while the two would overlap. */
  before: number | null;
  highest: { day: string; value: number };
}
export interface FillCosts {
  days: CostDay[];
  notCounted: number;
  usd: CostSummary | null;
  hype: CostSummary;
}

/** The average order priority of a paying fill, day by day. Null with too few days counted. */
export function fillCosts(all: readonly PfDay[]): FillCosts | null {
  const full = all.filter((day) => !day.partial);
  const byDay = new Map(full.map((day) => [day.day, day]));
  const priced = full.filter((day) => (day.fills ?? 0) > 0);
  if (priced.length < COST_NEEDS) return null;
  const days: CostDay[] = [];
  const middle = (key: CostUnit) => {
    const seen = days.slice(-COST_WINDOW).flatMap((day) => (day[key] === null ? [] : [day[key]]));
    return seen.length < COST_WINDOW_NEEDS ? null : quantile(seen, 0.5);
  };
  for (let ms = Date.parse(priced[0].day); ms <= Date.parse(full[full.length - 1].day); ms += DAY_MS) {
    const row = byDay.get(isoDay(ms));
    const hype = row && row.fills ? row.hype / row.fills : null;
    const one: CostDay = { day: isoDay(ms), hype, usd: hype === null || !row || row.closeUsd === null ? null : hype * row.closeUsd, middleHype: null, middleUsd: null };
    days.push(one);
    // A middle is given on a day that has a value: over a hole the two lines stop together.
    if (one.hype !== null) one.middleHype = middle("hype");
    if (one.usd !== null) one.middleUsd = middle("usd");
  }
  const summary = (key: CostUnit): CostSummary | null => {
    const known = days.flatMap((day) => (day[key] === null ? [] : [{ day: day.day, value: day[key] }]));
    if (known.length === 0) return null;
    const median = (list: readonly { value: number }[]) => quantile(list.map((one) => one.value), 0.5) ?? 0;
    return {
      days: Math.min(COST_DAYS, known.length),
      latest: median(known.slice(-COST_DAYS)),
      before: known.length >= 2 * COST_DAYS ? median(known.slice(-2 * COST_DAYS, -COST_DAYS)) : null,
      highest: known.reduce((best, one) => (one.value > best.value ? one : best)),
    };
  };
  const hype = summary("hype");
  return hype === null ? null : { days, notCounted: days.filter((day) => day.hype === null).length, usd: summary("usd"), hype };
}

/* ---- the days of the week ---- */

/** Whole weeks compared: every weekday has the same number of days when none is missing. */
export const WEEKDAY_WEEKS = 17;
/** The latest days, drawn apart: were the large ones only the recent ones? */
export const WEEKDAY_RECENT = 28;
/** Under two of each weekday a habit cannot be told from one day. */
const WEEKDAY_NEEDS = 14;
/** The scale stops a little over the day under which this share of the days sits, when the largest one is far above. */
const WEEKDAY_SCALE = 0.95;

export interface BurnDay {
  day: string;
  hype: number;
  recent: boolean;
}
export interface BurnWeekday {
  /** 0 is Monday. */
  weekday: number;
  days: BurnDay[];
  median: number;
}
export interface WeekdayBurn {
  lanes: BurnWeekday[];
  days: number;
  from: string;
  to: string;
  highest: BurnWeekday;
  lowest: BurnWeekday;
  /** The end of the scale, and the days past it. */
  top: number;
  above: number;
}

const weekdayOf = (day: string): number => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

/** The HYPE burned on each full day of the last weeks, by weekday. Null under two weeks. */
export function weekdayBurn(all: readonly PfDay[]): WeekdayBurn | null {
  const full = all.filter((day) => !day.partial);
  if (full.length === 0) return null;
  const last = Date.parse(full[full.length - 1].day);
  const kept = full.filter((day) => Date.parse(day.day) > last - WEEKDAY_WEEKS * 7 * DAY_MS);
  if (kept.length < WEEKDAY_NEEDS) return null;
  const days = kept.map((day): BurnDay => ({ day: day.day, hype: day.hype, recent: Date.parse(day.day) > last - WEEKDAY_RECENT * DAY_MS }));
  const lanes = [0, 1, 2, 3, 4, 5, 6].flatMap((weekday): BurnWeekday[] => {
    const own = days.filter((day) => weekdayOf(day.day) === weekday);
    const median = quantile(own.map((day) => day.hype), 0.5);
    return median === null ? [] : [{ weekday, days: own, median }];
  });
  const values = days.map((day) => day.hype);
  const largest = Math.max(...values);
  const usual = (quantile(values, WEEKDAY_SCALE) ?? largest) * 1.1;
  const top = largest > usual * 1.5 ? usual : largest * 1.04 || 1;
  return {
    lanes,
    days: days.length,
    from: days[0].day,
    to: days[days.length - 1].day,
    highest: lanes.reduce((best, lane) => (lane.median > best.median ? lane : best)),
    lowest: lanes.reduce((best, lane) => (lane.median < best.median ? lane : best)),
    top,
    above: values.filter((value) => value > top).length,
  };
}

/* ---- the payers, how often against how much ---- */

/** The payers drawn apart, by the HYPE they paid. */
export const PAYERS_TOP = 10;
/** Under this many payers two groups cannot be compared. */
const PAYERS_NEEDS = 20;

export interface PayerDot {
  address: string;
  rank: number;
  hype: number;
  fills: number;
  /** HYPE a fill, an average. */
  each: number;
}
interface PayerMiddle {
  fills: number;
  each: number;
}
export interface PayerDots {
  rows: PayerDot[];
  top: PayerMiddle;
  others: PayerMiddle;
}

/** Each ranked payer by the fills it paid on and the HYPE it paid on each. Null with too few payers. */
export function payerDots(payers: readonly PfPayer[]): PayerDots | null {
  const rows = payers.map(({ address, hype, fills }, index) => ({ address, rank: index + 1, hype, fills, each: fills > 0 ? hype / fills : 0 })).filter((row) => row.each > 0);
  if (rows.length < PAYERS_NEEDS) return null;
  const middle = (list: readonly PayerDot[]): PayerMiddle => ({ fills: quantile(list.map((row) => row.fills), 0.5) ?? 0, each: quantile(list.map((row) => row.each), 0.5) ?? 0 });
  return { rows, top: middle(rows.filter((row) => row.rank <= PAYERS_TOP)), others: middle(rows.filter((row) => row.rank > PAYERS_TOP)) };
}

/* ---- the running total ---- */

/** The latest days whose part of the total is said. */
export const TOTAL_RECENT = 30;

export interface RunningBurn {
  days: { day: string; hype: number | null; total: number; totalUsd: number }[];
  total: number;
  /** Each day at its own close. Null when a day has no close. */
  totalUsd: number | null;
  recent: number;
  /** Days the source did not serve: the total goes on without them. */
  missing: number;
}

/** Every HYPE of order priority added up from the first day served. Null under a week. */
export function runningBurn(all: readonly PfDay[]): RunningBurn | null {
  const full = all.filter((day) => !day.partial);
  if (full.length < 7) return null;
  const byDay = new Map(full.map((day) => [day.day, day]));
  const days: RunningBurn["days"] = [];
  let [total, totalUsd] = [0, 0];
  for (let ms = Date.parse(full[0].day); ms <= Date.parse(full[full.length - 1].day); ms += DAY_MS) {
    const row = byDay.get(isoDay(ms));
    total += row?.hype ?? 0;
    totalUsd += (row?.hype ?? 0) * (row?.closeUsd ?? 0);
    days.push({ day: isoDay(ms), hype: row?.hype ?? null, total, totalUsd });
  }
  return {
    days,
    total,
    totalUsd: full.some((day) => day.closeUsd === null) ? null : totalUsd,
    recent: days.slice(-TOTAL_RECENT).reduce((sum, day) => sum + (day.hype ?? 0), 0),
    missing: days.filter((day) => day.hype === null).length,
  };
}
