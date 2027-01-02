import type { ActiveDays, Block, FeesDays, TradersActiveSeries, TradersDays, TradersOverview } from "@/services/traders";
// From the file itself: the checks of scripts/ load this one without the HTTP layer.
import { TRADERS_REASON } from "@/services/traders/types";
import { DAY_MS } from "../shared/days";

/**
 * The pure model of the Traders Overview: what the panels and the Report take from the answer, with no React in it. A
 * figure that was not read is `null`, never 0.
 */

const blocksOf = (data: TradersOverview): ReadonlyArray<Block<unknown>> => [data.glance, data.activeSeries, data.winners, data.accountSize, data.concentration, data.top5, data.liquidated, data.positions];

const readTimes = (data: TradersOverview) => blocksOf(data).flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));

/** The oldest and the newest read time among the blocks with figures: the page says the whole range, never one time for all. */
export function readRange(data: TradersOverview): { from: number; to: number } | null {
  const times = readTimes(data);
  return times.length === 0 ? null : { from: Math.min(...times), to: Math.max(...times) };
}

/** The windows of the active traders chart: hours of one sample each. */
export const SERIES_WINDOWS = [
  { value: "7d", label: "7d", hours: 168 },
  { value: "30d", label: "30d", hours: 720 },
] as const;
export type SeriesWindow = (typeof SERIES_WINDOWS)[number]["value"];

export interface SeriesPoint {
  time: number;
  value: number;
}

/** What the chart and its figures say about one window: the samples, the change between the first and the last complete hour, the peak and the low. */
export interface SeriesView {
  points: SeriesPoint[];
  /** The complete hours only: the hour in progress is drawn but never compared. */
  first: SeriesPoint | null;
  last: SeriesPoint | null;
  change: number | null;
  peak: SeriesPoint | null;
  low: SeriesPoint | null;
  /** The first complete hour when the record starts a day or more after the window does: the figures then name it. */
  startsAt: number | null;
}

export function seriesView(series: TradersActiveSeries, hours: number): SeriesView {
  const since = series.hourInProgress - hours * 3_600_000;
  const points = series.points.filter((point) => point.time > since);
  const complete = points.filter((point) => point.time < series.hourInProgress);
  const first = complete[0] ?? null;
  const last = complete[complete.length - 1] ?? null;
  let peak: SeriesPoint | null = null;
  let low: SeriesPoint | null = null;
  for (const point of complete) {
    if (!peak || point.value > peak.value) peak = point;
    if (!low || point.value < low.value) low = point;
  }
  const change = first && last && first !== last && first.value > 0 ? last.value / first.value - 1 : null;
  const startsAt = first && first.time - since > DAY_MS ? first.time : null;
  return { points, first, last, change, peak, low, startsAt };
}

/** The hourly slots of a window, oldest first, a missing hour a gap (`null`): the line never bridges a hole. */
export function hourlySlots(view: SeriesView, hourInProgress: number, hours: number): { times: number[]; values: Array<number | null> } {
  const byTime = new Map(view.points.map((point) => [point.time, point.value]));
  const times: number[] = [];
  for (let i = hours - 1; i >= 0; i -= 1) times.push(hourInProgress - i * 3_600_000);
  return { times, values: times.map((time) => byTime.get(time) ?? null) };
}

/** The share of `part` in `whole`, or null when the whole is not above zero. */
export const shareOf = (part: number, whole: number): number | null => (whole > 0 ? part / whole : null);

/** Days drawn by the daily charts of the page, their height in Both, and the rows their tables open on. */
export const DAYS_DRAWN = 30;
export const DAYS_HEIGHT = 224;
export const DAYS_FIRST_ROWS = 7;

export interface FeesDay {
  day: number;
  fees: number;
  count: number;
  /** Fees over addresses, dollars. */
  each: number;
}

/**
 * Why there is no day of liquidations to draw. `none` only when the days were read and none is stored yet; a read on its
 * way is `loading`, and a read or a block that failed is `unread`: neither is ever said to be not collected.
 */
export function noLiquidationDays(days: TradersDays | null, failed: boolean): "loading" | "unread" | "none" {
  if (days === null) return failed ? "unread" : "loading";
  return days.liquidated.data !== null || days.liquidated.reasons.includes(TRADERS_REASON.liquidatedDaysEmpty) ? "none" : "unread";
}

/**
 * Which of its two reads the liquidated panel takes its state and its read time from. The figures at the top are those of
 * the last 24 hours, so as soon as they are read the panel is dated by them, never by the closed days under them.
 * With no figure and no day, a read of the overview still on its way is what the panel waits for.
 */
export function liquidatedStandsOn(hasFigures: boolean, days: number, overviewRead: boolean): "figures" | "days" {
  if (hasFigures) return "figures";
  return days > 0 || overviewRead ? "days" : "figures";
}

/** True when the back could not read the daily samples: the counts and the fees are then unread, not missing days. */
export const samplesUnread = (days: TradersDays | null) => [days?.active, days?.fees].some((block) => block?.reasons.includes(TRADERS_REASON.samplesNotRead));

/** The days that have both samples: a day without its count is left out, never divided by the count of another day. */
export function feesPerTrader(fees: FeesDays["rows"], active: ActiveDays["rows"]): FeesDay[] {
  const counts = new Map(active.map(({ day, count }) => [day, count]));
  return fees.flatMap(({ day, usd }) => {
    const count = counts.get(day);
    return count ? [{ day, fees: usd, count, each: usd / count }] : [];
  });
}

export interface ReportDay {
  day: number;
  wallets: number | null;
  count: number | null;
  each: number | null;
}

/** The last closed days for the Report, newest first: what was stored of each, null for what was not. */
export function reportDays(days: TradersDays | null, most = 14): ReportDay[] {
  const active = days?.active.data?.rows ?? [];
  const liquidated = days?.liquidated.data?.rows ?? [];
  const fees = feesPerTrader(days?.fees.data?.rows ?? [], active);
  return [...new Set([...active, ...liquidated].map(({ day }) => day))]
    .sort((a, b) => b - a)
    .slice(0, most)
    .map((day) => ({ day, wallets: liquidated.find((row) => row.day === day)?.wallets ?? null, count: active.find((row) => row.day === day)?.count ?? null, each: fees.find((row) => row.day === day)?.each ?? null }));
}
