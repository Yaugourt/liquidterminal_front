import { NEW_MARKET_VOLUME_REASON, type NewMarket } from "@/services/hip3/new-market-volume";
import { OFF_HOURS_REASON, type OffHoursDay } from "@/services/hip3/off-hours";

/* The figures of the two panels whose data is a paid read, pure. */

/** The switch of the paid read is off, or its first read is not made: nothing failed. */
export const PAID_EMPTY: Readonly<Record<string, string>> = {
  [OFF_HOURS_REASON.OFF]: "Not collected yet",
  [OFF_HOURS_REASON.NOT_READ]: "The first reading is not made yet",
  [NEW_MARKET_VOLUME_REASON.OFF]: "Not collected yet",
  [NEW_MARKET_VOLUME_REASON.NOT_READ]: "The first reading is not made yet",
};

/** Under this many New York days the share is one week's mood, not a usual figure. */
export const OFF_HOURS_MIN_DAYS = 7;

export const isClosedDay = (day: OffHoursDay): boolean => day.kind === "weekend" || day.kind === "holiday";

export interface OffHoursSummary {
  days: number;
  /** Of all the volume of the days, the part traded while New York was closed. */
  share: number;
  /** The same on the days the exchange opens, or null without one. */
  tradingShare: number | null;
  tradingDays: number;
  /** The part of all the volume done on weekends and holidays. */
  closedDaysShare: number;
}

const sum = (days: readonly OffHoursDay[], key: "volumeUsd" | "closedUsd") => days.reduce((total, day) => total + day[key], 0);

/** Null under `OFF_HOURS_MIN_DAYS` days, or with no volume at all. */
export function offHoursSummary(days: readonly OffHoursDay[]): OffHoursSummary | null {
  const volume = sum(days, "volumeUsd");
  if (days.length < OFF_HOURS_MIN_DAYS || volume <= 0) return null;
  const open = days.filter((day) => !isClosedDay(day));
  const openVolume = sum(open, "volumeUsd");
  return {
    days: days.length,
    share: sum(days, "closedUsd") / volume,
    tradingShare: openVolume > 0 ? sum(open, "closedUsd") / openVolume : null,
    tradingDays: open.length,
    closedDaysShare: sum(days.filter(isClosedDay), "volumeUsd") / volume,
  };
}

export const AGES = [1, 7, 30, 90] as const;
export type Age = (typeof AGES)[number];
export const volumeAt = (market: NewMarket, age: Age): number | null => market[`d${age}`];

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** Under this many markets with both days a middle market is not given. */
export const KEPT_MIN_MARKETS = 5;

export interface Kept {
  age: Exclude<Age, 1>;
  /** Markets with a volume on day 1 (above 0) and on this day. */
  markets: number;
  /** The middle market's volume of the day over its own volume of day 1. */
  median: number | null;
  /** How many of them traded less than on day 1. */
  lower: number;
}

/** The same markets on both days, never one column's middle over another's. */
export function keptAt(markets: readonly NewMarket[], age: Exclude<Age, 1>): Kept {
  const ratios = markets.flatMap((market) => {
    const [first, later] = [market.d1, volumeAt(market, age)];
    return first !== null && first > 0 && later !== null ? [later / first] : [];
  });
  return { age, markets: ratios.length, median: ratios.length >= KEPT_MIN_MARKETS ? median(ratios) : null, lower: ratios.filter((ratio) => ratio < 1).length };
}

export const keptFigures = (markets: readonly NewMarket[]): Kept[] => ([7, 30, 90] as const).map((age) => keptAt(markets, age)).filter((kept) => kept.median !== null);

/** The day 30 figure when there is one, else the latest day that has one. */
export const headlineKept = (kept: readonly Kept[]): Kept | null => kept.find((entry) => entry.age === 30) ?? kept.at(-1) ?? null;
