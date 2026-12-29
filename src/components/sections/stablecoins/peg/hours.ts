import type { Deviation } from "@/services/stable";

/*
 * "When does USDT0 trade most?": the hourly dollars of the 90 day peg history, set side by side by hour of the UTC day.
 * Pure arithmetic. An hour the history does not hold had no trade (the contract says so): it is a true $0, and it counts.
 */

const HOUR_MS = 3_600_000;

export interface HourSlot {
  at: number;
  usd: number;
  trades: number;
}
export interface TradingHour {
  /** 0 to 23, UTC. */
  hour: number;
  /** One a day, oldest first. */
  slots: readonly HourSlot[];
  medianUsd: number;
  /** Half of the days are between these two. */
  lowUsd: number;
  highUsd: number;
  usd: number;
}
export interface TradingHours {
  from: number;
  to: number;
  hours: readonly TradingHour[];
  slots: number;
  withoutTrade: number;
  usd: number;
  busiest: TradingHour;
  quietest: TradingHour;
}

function quantile(sorted: readonly number[], q: number): number {
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.min(sorted.length - 1, low + 1)] - sorted[low]) * (at - low);
}

/** Null when the row does not hold the hourly history of 90 days, or when it is too short for a day to be seen whole. */
export function tradingHours(row: Deviation | undefined): TradingHours | null {
  const window = row?.windows["90d"];
  if (!row || !window || row.series.range !== "90d" || row.series.step !== "hour" || window.slots < 24) return null;
  const traded = new Map(row.series.points.map(([at, , usd, trades]) => [at, { usd, trades }]));
  const slots = Array.from({ length: window.slots }, (_, i): HourSlot => {
    const at = window.from + i * HOUR_MS;
    return { at, ...(traded.get(at) ?? { usd: 0, trades: 0 }) };
  });
  const hours = Array.from({ length: 24 }, (_, hour): TradingHour => {
    const own = slots.filter((slot) => new Date(slot.at).getUTCHours() === hour);
    const sorted = own.map((slot) => slot.usd).sort((a, b) => a - b);
    return { hour, slots: own, medianUsd: quantile(sorted, 0.5), lowUsd: quantile(sorted, 0.25), highUsd: quantile(sorted, 0.75), usd: sorted.reduce((sum, usd) => sum + usd, 0) };
  });
  return {
    from: window.from,
    to: window.to,
    hours,
    slots: slots.length,
    withoutTrade: slots.filter((slot) => slot.trades === 0).length,
    usd: hours.reduce((sum, one) => sum + one.usd, 0),
    busiest: hours.reduce((most, one) => (one.medianUsd > most.medianUsd ? one : most)),
    quietest: hours.reduce((least, one) => (one.medianUsd < least.medianUsd ? one : least)),
  };
}

/** The scale of the dots, in powers of ten: $100 to $1M, and further up when a median asks for it. */
export const LOW_USD = 100;
export function hoursScale({ busiest, hours }: TradingHours): { domain: readonly [number, number]; highUsd: number; under: number; over: number } {
  const high = Math.max(6, Math.ceil(Math.log10(Math.max(1, busiest.medianUsd))));
  const all = hours.flatMap((one) => one.slots);
  return { domain: [Math.log10(LOW_USD), high], highUsd: 10 ** high, under: all.filter((slot) => slot.trades > 0 && slot.usd < LOW_USD).length, over: all.filter((slot) => slot.usd > 10 ** high).length };
}

export const hourText = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
