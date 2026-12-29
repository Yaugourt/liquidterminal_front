import type { BuybackDays, BuybackPace, BuybacksGlance, BuybacksShareOfVolume } from "@/services/hype";
import { DAY_MS, dayKey, dayMs, daysBetween } from "../shared/format";
import type { FundSlot } from "../shared/fund";
import { reasonText } from "../shared/labels";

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

/** The days of a list on an even axis: the ones it lacks between its ends come back as null. */
export function onDayAxis<T extends { day: string }>(rows: readonly T[]): { day: string; row: T | null }[] {
  if (rows.length === 0) return [];
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const out: { day: string; row: T | null }[] = [];
  for (let ms = dayMs(rows[0].day); ms <= dayMs(rows[rows.length - 1].day); ms += DAY_MS) out.push({ day: dayKey(ms), row: byDay.get(dayKey(ms)) ?? null });
  return out;
}
