import { PERP_GAP_REASON, type PerpGapPair } from "@/services/spot/perp-gap";

/* The figures of the spot against perp panel, pure. */

/** The switch of the paid read is off, or its first read is not made: nothing failed. */
export const PERP_GAP_EMPTY: Readonly<Record<string, string>> = { [PERP_GAP_REASON.OFF]: "Not collected yet", [PERP_GAP_REASON.NOT_READ]: "The first reading is not made yet" };

const HOUR_MS = 3_600_000;
/** Under a day of hours there is no "usual" to speak of. */
export const PERP_GAP_MIN_HOURS = 24;

export interface GapHour {
  at: number;
  /** (spot / perp - 1) x 10,000: under 0 spot is cheaper. */
  bp: number;
  spot: number;
  perp: number;
}

/** The hours that have both closes, oldest first. */
export function gapHours(pair: PerpGapPair): GapHour[] {
  return pair.spot.flatMap((spot, i) => {
    const perp = pair.perp[i] ?? null;
    return spot === null || perp === null || perp <= 0 ? [] : [{ at: pair.t0 + i * HOUR_MS, spot, perp, bp: (spot / perp - 1) * 10_000 }];
  });
}

export interface GapSummary {
  hours: number;
  latest: GapHour;
  median: number;
  min: number;
  max: number;
  /** Part of the hours where spot was cheaper. */
  cheaper: number;
}

const quantile = (sorted: readonly number[], part: number): number => {
  const at = (sorted.length - 1) * part;
  const [low, high] = [Math.floor(at), Math.ceil(at)];
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
};

/** Null under `PERP_GAP_MIN_HOURS` hours. */
export function gapSummary(hours: readonly GapHour[]): GapSummary | null {
  if (hours.length < PERP_GAP_MIN_HOURS) return null;
  const sorted = hours.map((hour) => hour.bp).sort((a, b) => a - b);
  return { hours: hours.length, latest: hours[hours.length - 1], median: quantile(sorted, 0.5), min: sorted[0], max: sorted[sorted.length - 1], cheaper: sorted.filter((bp) => bp < 0).length / sorted.length };
}

/**
 * How far the drawing goes, so that one wild hour does not flatten the week: past the middle 96% of the hours, the width of
 * that middle once more on each side, 2 bp at least. A value past it is held at the edge.
 */
export function gapBounds(hours: readonly GapHour[]): { low: number; high: number } {
  if (hours.length === 0) return { low: 0, high: 0 };
  const sorted = hours.map((hour) => hour.bp).sort((a, b) => a - b);
  const [low, high] = [quantile(sorted, 0.02), quantile(sorted, 0.98)];
  const room = Math.max(2, high - low);
  return { low: low - room, high: high + room };
}

/** `-4.5 bp`, `+2.2 bp`, `0.0 bp`. */
export function bpFigure(bp: number): string {
  const text = Math.abs(bp).toFixed(1);
  return `${Number(text) === 0 ? "" : bp < 0 ? "-" : "+"}${text} bp`;
}
