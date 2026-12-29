import type { Block, Hip4Activity, Hip4ActivityDay, Hip4ActivityHistory, Hip4ActivitySizes, Hip4ActivityStep, Hip4FillRow, Hip4HoursPeriod, Hip4SizeClass, Hip4TradedMarket } from "@/services/hip4";

/**
 * The pure model of the HIP-4 Activity tab: what the panels and the Report take from the two answers, with no React in
 * it. A figure that was not read is `null`, never 0; a day with no reading is a hole, never a zero day.
 */

const DAY_MS = 86_400_000;

/** The four measures of the series, as the two switches name them. */
export type Measure = "fills" | "buy" | "fees" | "users";

export const measureOf = (bucket: { fills: number; buyNotionalUsdc: number; feesUsdc: number; users: number }, measure: Measure): number =>
  measure === "fills" ? bucket.fills : measure === "buy" ? bucket.buyNotionalUsdc : measure === "fees" ? bucket.feesUsdc : bucket.users;

/* ------------------------------------------------------------------ */
/* Read times                                                          */
/* ------------------------------------------------------------------ */

const readTimes = (activity: Hip4Activity | null, history: Hip4ActivityHistory | null): number[] => {
  const blocks: Block<unknown>[] = [
    ...(activity ? [activity.glance, activity.where, activity.mostTraded, activity.sizes] : []),
    ...(history ? [history.days, history.hours] : []),
  ];
  return blocks.flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
};

/** The newest read time among the blocks that have figures: what the top bar shows. */
export function newestReadAt(activity: Hip4Activity | null, history: Hip4ActivityHistory | null): number | null {
  const times = readTimes(activity, history);
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function oldestReadAt(activity: Hip4Activity | null, history: Hip4ActivityHistory | null): number | null {
  const times = readTimes(activity, history);
  return times.length === 0 ? null : Math.min(...times);
}

/* ------------------------------------------------------------------ */
/* Days                                                                */
/* ------------------------------------------------------------------ */

/** One UTC day of the axis; `point` is null for a day the series does not hold. */
export interface DaySlot {
  at: number;
  point: Hip4ActivityDay | null;
}

/** Every UTC day from the first point to the last, the holes included. */
export function daySlots(points: readonly Hip4ActivityDay[]): DaySlot[] {
  if (points.length === 0) return [];
  const byDay = new Map(points.map((point) => [point.at, point]));
  const first = points[0].at;
  const count = Math.round((points[points.length - 1].at - first) / DAY_MS) + 1;
  return Array.from({ length: count }, (_, index) => ({ at: first + index * DAY_MS, point: byDay.get(first + index * DAY_MS) ?? null }));
}

export type Range = "30d" | "90d" | "all";

/** The days of the range: the last 30 or 90 calendar days of the series, or all of them. */
export const rangeSlots = (slots: readonly DaySlot[], range: Range): DaySlot[] => (range === "all" ? [...slots] : slots.slice(-(range === "30d" ? 30 : 90)));

export interface DayValue {
  at: number;
  value: number;
}

export interface HistoryFacts {
  last: DayValue;
  /** Days of the range the series holds. */
  days: number;
  /** The sum over those days: null for distinct users, which never add up across days. */
  total: number | null;
  average: number;
  peak: DayValue;
  lowest: DayValue;
}

export function historyFacts(slots: readonly DaySlot[], measure: Measure): HistoryFacts | null {
  const values = slots.flatMap(({ point }) => (point ? [{ at: point.at, value: measureOf(point, measure) }] : []));
  if (values.length === 0) return null;
  const sum = values.reduce((total, day) => total + day.value, 0);
  return {
    last: values[values.length - 1],
    days: values.length,
    total: measure === "users" ? null : sum,
    average: sum / values.length,
    peak: values.reduce((best, day) => (day.value > best.value ? day : best)),
    lowest: values.reduce((best, day) => (day.value < best.value ? day : best)),
  };
}

/** The latest step inside the days shown; null when they hold none. */
export function latestStep(steps: readonly Hip4ActivityStep[], slots: readonly DaySlot[]): Hip4ActivityStep | null {
  if (slots.length === 0) return null;
  const inside = steps.filter((step) => step.at >= slots[0].at && step.at <= slots[slots.length - 1].at);
  return inside.length === 0 ? null : inside.reduce((latest, step) => (step.at > latest.at ? step : latest));
}

/** The day before a UTC day. */
export const dayBefore = (at: number): number => at - DAY_MS;

/* ------------------------------------------------------------------ */
/* Users and fills per user                                            */
/* ------------------------------------------------------------------ */

/**
 * The fills of a day over its distinct users: a mean over the addresses with at least one fill. A fill is one user's side
 * of a trade, so both sides are in it. Null without a user: there is no ratio, and never a 0.
 */
export const fillsPerUser = ({ fills, users }: { fills: number; users: number }): number | null => (users > 0 ? fills / users : null);

/** The two series of the split, one value per slot; a day with no reading is a hole in both. */
export function splitSeries(slots: readonly DaySlot[]): { users: Array<number | null>; perUser: Array<number | null> } {
  return {
    users: slots.map(({ point }) => (point ? point.users : null)),
    perUser: slots.map(({ point }) => (point ? fillsPerUser(point) : null)),
  };
}

export interface Extremes {
  lowest: DayValue;
  highest: DayValue;
}

const extremes = (values: readonly DayValue[]): Extremes | null =>
  values.length === 0
    ? null
    : { lowest: values.reduce((best, day) => (day.value < best.value ? day : best)), highest: values.reduce((best, day) => (day.value > best.value ? day : best)) };

export interface SplitFacts {
  first: number;
  last: { at: number; users: number; perUser: number | null };
  /** Days the series holds in the slots. */
  days: number;
  users: Extremes;
  /** Null when no day has a user. */
  perUser: Extremes | null;
  /** Days the series holds with no user: they have no ratio. */
  withoutUsers: number;
}

export function splitFacts(slots: readonly DaySlot[]): SplitFacts | null {
  const points = slots.flatMap(({ point }) => (point ? [point] : []));
  const users = extremes(points.map((point) => ({ at: point.at, value: point.users })));
  if (users === null) return null;
  const ratios = points.flatMap((point) => {
    const value = fillsPerUser(point);
    return value === null ? [] : [{ at: point.at, value }];
  });
  const last = points[points.length - 1];
  return {
    first: points[0].at,
    last: { at: last.at, users: last.users, perUser: fillsPerUser(last) },
    days: points.length,
    users,
    perUser: extremes(ratios),
    withoutUsers: points.length - ratios.length,
  };
}

/** The slots that carry a date under a time axis: `most` at most, evenly spaced and counted back from the last one. */
export function axisSlots(count: number, most: number): number[] {
  const every = Math.max(1, Math.ceil(count / Math.max(1, most)));
  return Array.from({ length: Math.ceil(count / every) }, (_, index) => count - 1 - index * every).reverse();
}

/* ------------------------------------------------------------------ */
/* Hours of the day                                                    */
/* ------------------------------------------------------------------ */

export interface HourFacts {
  busiest: { hour: number; value: number };
  quietest: { hour: number; value: number };
  /** The busiest mean over the quietest; null when the quietest is 0. */
  ratio: number | null;
}

export function hourFacts(period: Hip4HoursPeriod, measure: Measure): HourFacts | null {
  if (period.days === 0 || period.hours.length === 0) return null;
  const values = period.hours.map((hour) => ({ hour: hour.hour, value: measureOf(hour.mean, measure) }));
  const busiest = values.reduce((best, entry) => (entry.value > best.value ? entry : best));
  const quietest = values.reduce((best, entry) => (entry.value < best.value ? entry : best));
  return { busiest, quietest, ratio: quietest.value > 0 ? busiest.value / quietest.value : null };
}

/* ------------------------------------------------------------------ */
/* Markets                                                             */
/* ------------------------------------------------------------------ */

/** The share of the contracts held by the first `count` markets (fewer when the list is shorter); null when unknown. */
export function heldByFirst(rows: readonly Hip4TradedMarket[], count: number): { markets: number; share: number } | null {
  const markets = Math.min(count, rows.length);
  const share = markets === 0 ? null : rows[markets - 1].cumulativeShare;
  return share === null ? null : { markets, share };
}

/** Under this part of the largest value of its column no bar is drawn: it could not be told from nothing. */
export const BAR_FLOOR = 0.005;

/* ------------------------------------------------------------------ */
/* Fill sizes and fills                                                */
/* ------------------------------------------------------------------ */

/** A part of a total, or null when there is no total to take a part of. */
export const partOf = (value: number, total: number): number | null => (total > 0 ? value / total : null);

/** How long a sizes block may miss of its window before the page says so: one missed minute is not worth a sentence. */
const COVERAGE_SLACK_MS = 60_000;

/**
 * True when the counts cover their whole window. The window is the running hour and the 23 before it, so it is 23 to 24
 * hours long: it is never compared with 24 hours.
 */
export const coversWindow = ({ from, to, coveredMs }: Pick<Hip4ActivitySizes, "from" | "to" | "coveredMs">): boolean => coveredMs >= to - from - COVERAGE_SLACK_MS;

export const sizeClassId = (size: Hip4SizeClass): string => `${size.min}-${size.max ?? "up"}`;

/** A key for a line: the two sides of a trade share their `tid`, so the user and the side are part of it. */
export const fillId = (row: Hip4FillRow): string => `${row.time}-${row.tid ?? ""}-${row.coin}-${row.user}-${row.dir ?? row.kind}-${row.sz}`;
