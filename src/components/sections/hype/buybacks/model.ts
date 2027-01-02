import type { BuybackDays, BuybackPace, BuybacksGlance, BuybacksShareOfVolume } from "@/services/hype";
import { DAY_MS, dayKey, dayMs, daysBetween } from "../shared/format";
import type { FundSlot } from "../shared/fund";
import { reasonText } from "../shared/labels";
import { heldTop, medianOf } from "../shared/stats";

/** Every day the back gives, the days it could not read at their place, and the day in progress when it was read. */
export function buybackSlots(data: BuybackDays, today: BuybacksGlance["today"]): FundSlot[] {
  const slots = new Map<string, FundSlot>();
  for (const range of data.missing) for (const day of daysBetween(range.from, range.to)) slots.set(day, { day, read: null, reason: reasonText(range.reason) });
  for (const row of data.unverifiedDays) slots.set(row.day, { day: row.day, read: null, reason: reasonText("HYPE_DAY_UNVERIFIED") });
  for (const row of data.days) slots.set(row.day, { day: row.day, read: row });
  if (today) slots.set(today.day, { day: today.day, read: today, running: true });
  const days = [...slots.keys()].sort();
  if (days.length === 0) return [];
  return daysBetween(days[0], days[days.length - 1]).map((day) => slots.get(day) ?? { day, read: null });
}

/** Every day of the span on an even axis: a day left out keeps its place and has no value. */
export function shareSlots(data: BuybacksShareOfVolume): { day: string; read: BuybacksShareOfVolume["days"][number] | null }[] {
  const read = new Map(data.days.map((row) => [row.day, row]));
  return daysBetween(data.from, data.to).map((day) => ({ day, read: read.get(day) ?? null }));
}

export const lowestDay = (data: BuybackDays) => data.days.reduce<BuybackDays["days"][number] | null>((low, row) => (low === null || row.usd < low.usd ? row : low), null);

const HOUR_MS = 3_600_000;
export type PaceHour = BuybackPace["hours"][number];
/** The hours of a window on an even axis; an hour the back does not give was not read. */
export function paceHours(pace: BuybackPace, from: number): { at: number; hour: PaceHour | null }[] {
  const last = pace.hours.at(-1)?.at;
  if (last === undefined) return [];
  const read = new Map(pace.hours.map((hour) => [hour.at, hour]));
  const out: { at: number; hour: PaceHour | null }[] = [];
  for (let at = from; at <= last; at += HOUR_MS) out.push({ at, hour: read.get(at) ?? null });
  return out;
}

export interface PaceFigures {
  /** The closed hours read. An hour in progress is in none of these figures. */
  closed: number;
  mean: number;
  busiest: { at: number; value: number };
}
/** The average and the busiest closed hour of a window, in the unit its bars are drawn in. Null when no closed hour was read. */
export function paceFigures(hours: readonly { hour: PaceHour | null }[], measure: "usd" | "hype" | "fills"): PaceFigures | null {
  const closed = hours.flatMap(({ hour }) => (hour && !hour.inProgress ? [hour] : []));
  if (closed.length === 0) return null;
  const busiest = closed.reduce((best, row) => (row[measure] > best[measure] ? row : best));
  return { closed: closed.length, mean: closed.reduce((sum, row) => sum + row[measure], 0) / closed.length, busiest: { at: busiest.at, value: busiest[measure] } };
}

/* ---- at which hour of the day the fund buys ---- */

/** Under this many closed hours, an hour of the day has no median. */
const HOUR_NEEDS = 5;
/** Purchases come in bursts: up to one hour in twenty is held on the top edge, so the median hours can be read. */
const HOURS_HELD = 20;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

export interface HourOfDay {
  /** 0 to 23, UTC. */
  hour: number;
  /** Closed hours read, and those with no purchase among them. */
  read: number;
  noPurchase: number;
  median: number | null;
  lowest: number;
  highest: number;
}
type MedianHour = HourOfDay & { median: number };
export interface HoursOfDay {
  /** Every closed hour read. `place`: where its day stands between the first one (0) and the last (1). */
  dots: { at: number; hour: number; usd: number; place: number }[];
  hours: HourOfDay[];
  busiest: MedianHour;
  quietest: MedianHour;
  /** Median of every closed hour, whatever the hour of the day. */
  median: number;
  /** The first and the last day read. */
  from: number;
  to: number;
  top: { cap: number; held: number };
  /** The hour with the highest median in each half of the days: does the answer hold? Null when a half is too short. */
  halves: [number, number] | null;
}

const hourOf = (at: number) => Math.floor((at % DAY_MS) / HOUR_MS);
const dayOf = (at: number) => at - (at % DAY_MS);
function byHour(rows: readonly PaceHour[]): HourOfDay[] {
  return HOURS.map((hour) => {
    const usd = rows.filter((row) => hourOf(row.at) === hour).map((row) => row.usd);
    return { hour, read: usd.length, noPurchase: usd.filter((value) => value === 0).length, median: usd.length >= HOUR_NEEDS ? medianOf(usd) : null, lowest: usd.length > 0 ? Math.min(...usd) : 0, highest: usd.length > 0 ? Math.max(...usd) : 0 };
  });
}
const highestMedian = (hours: readonly MedianHour[]) => hours.reduce((best, row) => (row.median > best.median ? row : best));
const withMedian = (hours: readonly HourOfDay[]) => hours.filter((row): row is MedianHour => row.median !== null);

/** The closed hours read, by hour of the UTC day. Null until every hour of the day has a median: a partial ranking would name a busiest hour too soon. */
export function hoursOfDay(pace: BuybackPace): HoursOfDay | null {
  const closed = pace.hours.filter((row) => !row.inProgress);
  const hours = byHour(closed);
  const known = withMedian(hours);
  if (known.length < HOURS.length) return null;
  const days = [...new Set(closed.map((row) => dayOf(row.at)))].sort((a, b) => a - b);
  const [from, to] = [days[0], days[days.length - 1]];
  const middle = days[Math.floor(days.length / 2)];
  const [first, second] = [closed.filter((row) => row.at < middle), closed.filter((row) => row.at >= middle)].map((rows) => withMedian(byHour(rows)));
  const all = closed.map((row) => row.usd);
  return {
    dots: closed.map((row) => ({ at: row.at, hour: hourOf(row.at), usd: row.usd, place: to > from ? (dayOf(row.at) - from) / (to - from) : 0.5 })),
    hours,
    busiest: highestMedian(known),
    quietest: known.reduce((low, row) => (row.median < low.median ? row : low)),
    median: medianOf(all) ?? 0,
    from,
    to,
    top: heldTop(all, HOURS_HELD) ?? { cap: Math.max(...all, 1) * 1.04, held: 0 },
    halves: first.length === HOURS.length && second.length === HOURS.length ? [highestMedian(first).hour, highestMedian(second).hour] : null,
  };
}

export const hourText = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
/** Whether the busiest hour is the same in both halves of the days, in words. */
export function halvesText({ busiest, halves }: HoursOfDay): string {
  if (halves === null) return "";
  const [a, b] = halves;
  if (a === b) return a === busiest.hour ? `${hourText(a)} is also first in each half of the days` : `${hourText(a)} is first in each half of the days`;
  return `The first hour changes: ${hourText(a)} in the first half of the days, ${hourText(b)} in the second`;
}

/** The days of a list on an even axis: the ones it lacks between its ends come back as null. */
export function onDayAxis<T extends { day: string }>(rows: readonly T[]): { day: string; row: T | null }[] {
  if (rows.length === 0) return [];
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const out: { day: string; row: T | null }[] = [];
  for (let ms = dayMs(rows[0].day); ms <= dayMs(rows[rows.length - 1].day); ms += DAY_MS) out.push({ day: dayKey(ms), row: byDay.get(dayKey(ms)) ?? null });
  return out;
}
