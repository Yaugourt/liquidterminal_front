import type { PerpsSeries } from "@/services/perps";
import { median } from "../../traders/activity/model";

/*
 * "At which hours of the day does a market trade the most?": the estimated dollar volume of each closed hour of the last 7 days
 * (`vUsdK` of the price lines), grouped by UTC hour. Without any drawing, so the check script can run it.
 */

const HOUR_MS = 3_600_000;
export const HOURS_DAYS = 7;
export const HOURS_WINDOW = HOURS_DAYS * 24;
/** An hour of the day gets a median from this many days: under it there is no habit to speak of. */
export const HOURS_MIN_DAYS = 4;
/** An hour whose median is within this share of the highest one is as good as first: 7 days cannot tell them apart. */
export const HOURS_NEAR = 0.1;
/** The scale stops at this many times the highest median, so one exceptional hour does not crush the rest. */
const SCALE_MEDIANS = 2;

export interface HourLane {
  hour: number;
  /** One per day that has the hour, oldest first: a missing hour is not there, never a zero. */
  values: { t: number; usd: number }[];
  median: number | null;
}

export interface HoursOfMarket {
  lanes: HourLane[];
  present: number;
  busiest: HourLane | null;
  /** The other hours whose median is within `HOURS_NEAR` of the busiest one, in the order of the day. */
  near: HourLane[];
  quietest: HourLane | null;
  /** End of the scale, and how many hours are above it. */
  top: number;
  above: number;
  readAt: number;
}

export const hourText = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;

/** How far the first hour stands out: `14:00 and 15:00 are within 10% of the highest`, or that no other hour is. */
export function nearText(hours: HoursOfMarket): string {
  const share = `within ${Math.round(HOURS_NEAR * 100)}% of the highest`;
  if (hours.near.length === 0) return `No other hour is ${share}.`;
  if (hours.near.length === 1) return `${hourText(hours.near[0].hour)} is ${share}.`;
  if (hours.near.length > 3) return `${hours.near.length} other hours are ${share}.`;
  const names = hours.near.map((lane) => hourText(lane.hour));
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} are ${share}.`;
}

const total = (values: ReadonlyArray<number | null>): number => values.reduce<number>((sum, value) => sum + (value ?? 0), 0);

/** The markets that have hourly volume: BTC first, then the largest of the 7 days. */
export function hourMarkets(series: PerpsSeries | null): string[] {
  return Object.entries(series?.price ?? {})
    .flatMap(([id, line]) => (line.vUsdK?.some((value) => value !== null) ? [{ id, sum: total(line.vUsdK) }] : []))
    .sort((a, b) => Number(b.id === "BTC") - Number(a.id === "BTC") || b.sum - a.sum)
    .map((market) => market.id);
}

export function hoursOfMarket(series: PerpsSeries | null, id: string): HoursOfMarket | null {
  const line = series?.price[id];
  if (!line?.vUsdK) return null;
  const lanes: HourLane[] = Array.from({ length: 24 }, (_, hour) => ({ hour, values: [], median: null }));
  // The 168 hours that had closed when the line was read: the one still running is not in it.
  const end = Math.floor(line.readAt / HOUR_MS) * HOUR_MS;
  for (let t = end - HOURS_WINDOW * HOUR_MS; t < end; t += HOUR_MS) {
    const value = line.vUsdK[(t - line.t0) / HOUR_MS];
    if (value !== null && value !== undefined) lanes[new Date(t).getUTCHours()].values.push({ t, usd: value * 1000 });
  }
  for (const lane of lanes) lane.median = lane.values.length >= HOURS_MIN_DAYS ? median(lane.values.map((v) => v.usd)) : null;

  const values = lanes.flatMap((lane) => lane.values.map((v) => v.usd));
  if (values.length === 0) return null;
  const ranked = lanes.filter((lane) => lane.median !== null).sort((a, b) => (b.median as number) - (a.median as number));
  const highest = Math.max(...values);
  const top = (ranked.length > 0 ? Math.min(highest, SCALE_MEDIANS * (ranked[0].median as number)) : highest) || 1;
  return {
    lanes,
    present: values.length,
    busiest: ranked.length > 1 ? ranked[0] : null,
    near: ranked.slice(1).filter((lane) => (lane.median as number) >= (1 - HOURS_NEAR) * (ranked[0].median as number)).sort((a, b) => a.hour - b.hour),
    quietest: ranked.length > 1 ? ranked[ranked.length - 1] : null,
    top,
    above: values.filter((value) => value > top).length,
    readAt: line.readAt,
  };
}
