import type { Hip4Candle } from "@/services/hip4";

/** What the charts of a market's page take from the hourly trades, with no React and no HTTP in it. */

const HOUR_MS = 3_600_000;

/** Under this many hours with a trade the bars say nothing: the figures of the price history are enough. */
export const MIN_TRADED_HOURS = 5;

export interface SizeHour {
  /** The start of the hour. */
  t: number;
  contracts: number;
  trades: number;
  /** Contracts over trades; null for an hour without a trade, which is a gap and never a 0. */
  value: number | null;
}

/** One slot per hour from `from` to `to`, both starts of an hour: an hour the source leaves out had no trade. */
export function sizeHours(rows: readonly Hip4Candle[], from: number, to: number): SizeHour[] {
  const byHour = new Map(rows.map((row) => [row.t, row]));
  const hours: SizeHour[] = [];
  for (let t = from; t <= to; t += HOUR_MS) {
    const row = byHour.get(t);
    const trades = row?.n ?? 0;
    const contracts = trades > 0 ? (row?.v ?? 0) : 0;
    hours.push({ t, contracts, trades, value: trades > 0 ? contracts / trades : null });
  }
  return hours;
}

export interface SizeFacts {
  /** Hours with a trade. */
  traded: number;
  contracts: number;
  trades: number;
  /** Contracts over trades of the whole window; null without a trade. */
  overall: number | null;
  /** The first of the hours with the largest trades on average; null without a trade. */
  largest: SizeHour | null;
}

export function sizeFacts(hours: readonly SizeHour[]): SizeFacts {
  const traded = hours.filter((hour) => hour.value !== null);
  const contracts = traded.reduce((sum, hour) => sum + hour.contracts, 0);
  const trades = traded.reduce((sum, hour) => sum + hour.trades, 0);
  return {
    traded: traded.length,
    contracts,
    trades,
    overall: trades > 0 ? contracts / trades : null,
    largest: traded.reduce<SizeHour | null>((best, hour) => ((hour.value ?? 0) > (best?.value ?? -1) ? hour : best), null),
  };
}

export interface DayHour {
  /** The hour of the day, UTC, 0 to 23. */
  hour: number;
  /** How many of the hours held fall on it. */
  days: number;
  contracts: number;
  trades: number;
  /** Contracts a day in this hour, the days with no trade counted as 0; null for an hour of the day the window never holds. */
  average: number | null;
}

/** The hours of `sizeHours` gathered by hour of the day, the 24 of them in order. */
export function hoursOfDay(hours: readonly SizeHour[]): DayHour[] {
  const day = Array.from({ length: 24 }, (_, hour) => ({ hour, days: 0, contracts: 0, trades: 0 }));
  for (const { t, contracts, trades } of hours) {
    const slot = day[new Date(t).getUTCHours()];
    slot.days += 1;
    slot.contracts += contracts;
    slot.trades += trades;
  }
  return day.map((slot) => ({ ...slot, average: slot.days > 0 ? slot.contracts / slot.days : null }));
}

export interface DayHourFacts {
  /** The first of the hours of the day with the most contracts a day. */
  busiest: DayHour & { average: number };
  /** Its contracts over all of them. */
  share: number;
  contracts: number;
}

/** Null when no contract was traded in the window. */
export function dayHourFacts(day: readonly DayHour[]): DayHourFacts | null {
  const contracts = day.reduce((sum, slot) => sum + slot.contracts, 0);
  if (contracts <= 0) return null;
  const busiest = day.reduce((best, slot) => ((slot.average ?? -1) > (best.average ?? -1) ? slot : best)) as DayHour & { average: number };
  return { busiest, share: busiest.contracts / contracts, contracts };
}
