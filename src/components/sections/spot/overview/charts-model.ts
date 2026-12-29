import type { SpotDayPoint, SpotDays } from "@/services/spot";
import { median } from "../markets/breadth";

/** The figures of the two charts drawn from the volume by day. Only types are imported, so the chart check runs it as it is. */

const DAY_MS = 86_400_000;
/** Under this many days a share has no course to show. */
export const SHARE_MIN_DAYS = 5;
/** Under two of each weekday a habit cannot be told from one day. */
export const WEEKDAY_MIN_DAYS = 14;
/** The latest days, drawn apart among the dots. */
const RECENT_DAYS = 7;
/** A mark of the time axis every so many days, counted back from the newest. */
const MARK_EVERY_DAYS = 15;

export interface ShareDay {
  at: number;
  /** HYPE/USDC and every pair, in dollars; null for a day the answer does not hold. */
  hype: number | null;
  total: number | null;
  /** HYPE/USDC over the total; null without a day or without volume. */
  share: number | null;
}

/** One slot per UTC day from the first day held to the last: a day that is missing stays a hole. */
export function shareDays(points: readonly SpotDayPoint[]): ShareDay[] {
  const byDay = new Map(points.map((point) => [point.at, point]));
  const out: ShareDay[] = [];
  if (points.length === 0) return out;
  for (let at = points[0].at; at <= points[points.length - 1].at; at += DAY_MS) {
    const point = byDay.get(at);
    const total = point ? point.hypeUsdc + point.others : null;
    out.push({ at, hype: point?.hypeUsdc ?? null, total, share: point && total !== null && total > 0 ? point.hypeUsdc / total : null });
  }
  return out;
}

export interface ShareFacts {
  read: number;
  missing: number;
  last: { at: number; share: number } | null;
  median: number | null;
  highest: { at: number; share: number } | null;
}

export function shareFacts(days: readonly ShareDay[]): ShareFacts {
  const read = days.flatMap((day) => (day.share === null ? [] : [{ at: day.at, share: day.share }]));
  return {
    read: read.length,
    missing: days.length - read.length,
    last: read[read.length - 1] ?? null,
    median: median(read.map((day) => day.share)),
    highest: read.reduce<{ at: number; share: number } | null>((best, day) => (best === null || day.share > best.share ? day : best), null),
  };
}

/** The marks of the time axis: every 15th slot, counted back from the newest. */
export const dayMarks = (count: number): number[] => Array.from({ length: count }, (_, index) => index).filter((index) => (count - 1 - index) % MARK_EVERY_DAYS === 0);

export interface VolumeDay {
  at: number;
  volume: number;
  /** Among the last 7 days held. */
  recent: boolean;
}

export interface WeekdayVolume {
  /** 0 is Monday. */
  weekday: number;
  days: VolumeDay[];
  median: number;
}

export interface WeekdayFacts {
  lanes: WeekdayVolume[];
  days: number;
  /** The median day of Saturday and Sunday, and of Monday to Friday; null with no such day. */
  weekend: number | null;
  week: number | null;
  highest: number;
}

const weekdayOf = (at: number): number => (new Date(at).getUTCDay() + 6) % 7;

/**
 * The whole spot volume of each complete day, grouped by weekday, Monday first. A weekday with no day has no lane. A day
 * where both parts are zero is a day the source did not fill, not a day without a trade on any pair: it is left out.
 */
export function weekdayVolumes(data: SpotDays): WeekdayFacts {
  const filled = data.points.filter((point) => point.hypeUsdc + point.others > 0);
  const days = filled.map((point, index): VolumeDay => ({ at: point.at, volume: point.hypeUsdc + point.others, recent: index >= filled.length - RECENT_DAYS }));
  const lanes = [0, 1, 2, 3, 4, 5, 6].flatMap((weekday) => {
    const own = days.filter((day) => weekdayOf(day.at) === weekday);
    const middle = median(own.map((day) => day.volume));
    return middle === null ? [] : [{ weekday, days: own, median: middle }];
  });
  return {
    lanes,
    days: days.length,
    weekend: median(days.filter((day) => weekdayOf(day.at) >= 5).map((day) => day.volume)),
    week: median(days.filter((day) => weekdayOf(day.at) < 5).map((day) => day.volume)),
    highest: Math.max(0, ...days.map((day) => day.volume)),
  };
}
