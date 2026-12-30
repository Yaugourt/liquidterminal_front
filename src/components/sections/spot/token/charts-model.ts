import type { SpotCandle } from "@/services/spot";

/** The figures of the two charts of a token's hours. Only types are imported, so the chart check runs it as it is. */

export const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
/** Under five days of complete hours, an hour of the day has too few days behind it. */
export const HABIT_MIN_HOURS = 120;
/** Under this share of hours with a trade, the middle day of most hours of the day is zero: nothing to compare. */
export const HABIT_MIN_TRADED = 0.5;
/** Under this many hours with a trade there is no line to draw. */
export const TRADE_SIZE_MIN_HOURS = 5;

export interface HourSlot {
  /** Open of the hour, epoch ms. */
  t: number;
  /** The candle of the hour; null when it had no trade. */
  candle: SpotCandle | null;
}

/**
 * How much later than its read a copy can be served: ten minutes while it is called fresh, six hours at most after that
 * (`SPOT_CANDLES_SETTINGS` of the back). The back cuts the candles at the window counted from the moment it answers, and
 * does not give that moment: the hours it may have cut are not known, so they are left out, never shown without a trade.
 */
const SERVED_WITHIN_MS = { fresh: 10 * 60_000, older: 6 * HOUR_MS };

/**
 * The complete hours the candles cover, oldest first, a quiet one included: a source gives no candle, or a flat one with
 * no trade, for an hour without any. The hour running at the read is left out. A pair younger than the window, or without
 * a trade for its first day or more, starts at its first trade: nothing says it could be traded before.
 */
export function hourSlots(rows: readonly SpotCandle[], windowMs: number, readAt: number, fresh: boolean): HourSlot[] {
  const traded = new Map(rows.filter((candle) => candle.n > 0).map((candle) => [candle.t, candle]));
  if (traded.size === 0) return [];
  const first = Math.min(...traded.keys());
  const opened = readAt + (fresh ? SERVED_WITHIN_MS.fresh : SERVED_WITHIN_MS.older) - windowMs;
  const from = first - opened > DAY_MS ? first : Math.min(first, Math.ceil(opened / HOUR_MS) * HOUR_MS);
  const end = Math.floor(readAt / HOUR_MS) * HOUR_MS;
  return Array.from({ length: Math.max(0, Math.round((end - from) / HOUR_MS)) }, (_, index) => {
    const t = from + index * HOUR_MS;
    return { t, candle: traded.get(t) ?? null };
  });
}

const median = (values: readonly number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

export interface HourOfDay {
  /** UTC hour, 0 to 23. */
  hour: number;
  /** Days that hold this hour, and those of them with a trade in it. */
  days: number;
  traded: number;
  /** Median volume of the hour over its days, in the token, a day without a trade counted as 0. */
  median: number;
  /** The day this hour traded most; null when it never traded. */
  most: { t: number; volume: number } | null;
}

export interface HabitFacts {
  /** The 24 hours of the day, from 00 UTC. */
  hours: HourOfDay[];
  /** Complete hours held, and those with a trade. */
  slots: number;
  traded: number;
  /** The hours of the day with the highest and the lowest median. */
  busiest: HourOfDay | null;
  quietest: HourOfDay | null;
  /** The single hour that traded most. */
  largest: { t: number; volume: number } | null;
}

/** Volume by hour of the day: what each hour usually trades, over the days held. */
export function volumeByHour(slots: readonly HourSlot[]): HabitFacts {
  const hours = Array.from({ length: 24 }, (_, hour): HourOfDay => {
    const own = slots.filter((slot) => new Date(slot.t).getUTCHours() === hour);
    const most = own.reduce<{ t: number; volume: number } | null>((best, slot) => (slot.candle && (best === null || slot.candle.v > best.volume) ? { t: slot.t, volume: slot.candle.v } : best), null);
    return { hour, days: own.length, traded: own.filter((slot) => slot.candle).length, median: median(own.map((slot) => slot.candle?.v ?? 0)), most };
  });
  const held = hours.filter((entry) => entry.days > 0);
  return {
    hours,
    slots: slots.length,
    traded: slots.filter((slot) => slot.candle).length,
    busiest: held.reduce<HourOfDay | null>((best, entry) => (best === null || entry.median > best.median ? entry : best), null),
    quietest: held.reduce<HourOfDay | null>((best, entry) => (best === null || entry.median < best.median ? entry : best), null),
    largest: hours.reduce<{ t: number; volume: number } | null>((best, entry) => (entry.most && (best === null || entry.most.volume > best.volume) ? entry.most : best), null),
  };
}

export const habitDrawable = (facts: HabitFacts): boolean => facts.slots >= HABIT_MIN_HOURS && facts.traded >= facts.slots * HABIT_MIN_TRADED;

export interface TradeSizeFacts {
  /** One value per complete hour: volume over number of trades, in the token; null without a trade. */
  values: Array<number | null>;
  /** Hours with a trade, and without. */
  traded: number;
  empty: number;
  /** All the volume over all the trades: of the hours held, and of the last 24 of them. */
  overall: number | null;
  lastDay: number | null;
  /** The hour with the largest average. */
  largest: { t: number; size: number; trades: number } | null;
}

const perTrade = (slots: readonly HourSlot[]): number | null => {
  let volume = 0;
  let trades = 0;
  for (const { candle } of slots) {
    volume += candle?.v ?? 0;
    trades += candle?.n ?? 0;
  }
  return trades > 0 ? volume / trades : null;
};

/** The average size of a trade hour by hour. */
export function tradeSizes(slots: readonly HourSlot[]): TradeSizeFacts {
  const values = slots.map((slot) => (slot.candle ? slot.candle.v / slot.candle.n : null));
  const traded = values.filter((value) => value !== null).length;
  const largest = slots.reduce<TradeSizeFacts["largest"]>(
    (best, slot) => (slot.candle && (best === null || slot.candle.v / slot.candle.n > best.size) ? { t: slot.t, size: slot.candle.v / slot.candle.n, trades: slot.candle.n } : best),
    null
  );
  return { values, traded, empty: values.length - traded, overall: perTrade(slots), lastDay: perTrade(slots.slice(-24)), largest };
}
