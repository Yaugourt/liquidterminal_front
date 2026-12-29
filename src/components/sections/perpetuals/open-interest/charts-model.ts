import type { OiMarketRow, OiSeries } from "@/services/perps";

/**
 * What the two added charts of the Open interest tab draw: turnover market by market in its category, and the HIP-3
 * part of the open interest hour by hour. Pure: no HTTP layer, so
 * `scripts/charts/perpetuals-open-interest.check.mjs` runs it on the recorded answers.
 */

const HOUR_MS = 3_600_000;

/** A market under this open interest is not drawn: its ratio moves with one trade. */
export const TURNOVER_FLOOR_USD = 1_000_000;
/** A category with fewer markets than this shares one line with the others like it. */
export const LANE_MIN = 5;
export const SMALL_LANE = "small";

export interface TurnoverDot {
  id: string;
  category: string;
  ratio: number;
  oiUsd: number;
  volumeUsd: number | null;
}

export interface TurnoverLane {
  /** A category key, or `SMALL_LANE`. */
  key: string;
  dots: TurnoverDot[];
  median: number;
}

export interface Turnover {
  /** The categories by the open interest drawn, the merged line last. */
  lanes: TurnoverLane[];
  /** Keys of the categories merged in the last line. */
  merged: string[];
  drawn: number;
  /** Markets with a ratio but under the floor. */
  under: number;
  median: number;
  /** The end of the scale, and how many markets are past it (held at the edge). */
  scaleTo: number;
  outside: number;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The ends a scale may take: the first one that holds 95 markets in 100. */
const SCALE_ENDS = [0.5, 1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 40, 50, 100];

export function turnover(rows: readonly OiMarketRow[]): Turnover | null {
  const rated = rows.filter((row): row is OiMarketRow & { volumeOverOi: number; oiUsd: number } => row.volumeOverOi !== null && row.oiUsd !== null);
  const dots: TurnoverDot[] = rated.filter((row) => row.oiUsd >= TURNOVER_FLOOR_USD).map((row) => ({ id: row.id, category: row.category ?? "other", ratio: row.volumeOverOi, oiUsd: row.oiUsd, volumeUsd: row.volume24hUsd }));
  if (dots.length === 0) return null;
  const byKey = new Map<string, TurnoverDot[]>();
  for (const dot of dots) byKey.set(dot.category, [...(byKey.get(dot.category) ?? []), dot]);
  const held = (list: readonly TurnoverDot[]) => list.reduce((sum, dot) => sum + dot.oiUsd, 0);
  const groups = [...byKey].sort((a, b) => held(b[1]) - held(a[1]));
  const small = groups.filter(([, list]) => list.length < LANE_MIN);
  // One small category alone keeps its name.
  const merge = small.length > 1;
  const lanes: TurnoverLane[] = groups.filter(([, list]) => !merge || list.length >= LANE_MIN).map(([key, list]) => ({ key, dots: list, median: median(list.map((dot) => dot.ratio)) }));
  if (merge) {
    const list = small.flatMap(([, entries]) => entries);
    lanes.push({ key: SMALL_LANE, dots: list, median: median(list.map((dot) => dot.ratio)) });
  }
  const ratios = dots.map((dot) => dot.ratio).sort((a, b) => a - b);
  const most = ratios[Math.ceil(ratios.length * 0.95) - 1];
  const scaleTo = SCALE_ENDS.find((end) => end >= most) ?? Math.ceil(most);
  return {
    lanes,
    merged: merge ? small.map(([key]) => key) : [],
    drawn: dots.length,
    under: rated.length - dots.length,
    median: median(ratios),
    scaleTo,
    outside: ratios.filter((ratio) => ratio > scaleTo).length,
  };
}

/** The fewest hours that make a line. */
export const MIN_SHARE_HOURS = 5;

export interface SharePoint {
  time: number;
  /** HIP-3 over native plus HIP-3, 0 to 1. */
  share: number;
}

export interface Hip3Share {
  times: number[];
  /** Null for an hour one of the two perimeters has no figure for. */
  shares: Array<number | null>;
  nativeUsd: Array<number | null>;
  hip3Usd: Array<number | null>;
  nativeMarkets: Array<number | null>;
  hip3Markets: Array<number | null>;
  present: number;
  first: SharePoint | null;
  last: SharePoint | null;
  highest: SharePoint | null;
  lowest: SharePoint | null;
  /** Last minus first, a fraction (0.01 is one point). */
  change: number | null;
  /** How many markets each perimeter summed, least and most, over the hours drawn: a market that enters moves the share. */
  markets: { native: [number, number]; hip3: [number, number] } | null;
}

/** The two perimeters' series set side by side on one axis of hours: they are two reads, and need not end on the same hour. */
export function hip3Share(native: OiSeries, hip3: OiSeries): Hip3Share {
  const at = (series: OiSeries) => new Map(series.times.map((time, index) => [time, { usd: series.oiUsd[index] ?? null, markets: series.markets?.[index] ?? null }]));
  const left = at(native);
  const right = at(hip3);
  const all = [...native.times, ...hip3.times];
  const from = all.length ? Math.min(...all) : 0;
  const times = all.length ? Array.from({ length: Math.round((Math.max(...all) - from) / HOUR_MS) + 1 }, (_, index) => from + index * HOUR_MS) : [];
  const nativeUsd = times.map((time) => left.get(time)?.usd ?? null);
  const hip3Usd = times.map((time) => right.get(time)?.usd ?? null);
  const shares = times.map((_, index) => {
    const n = nativeUsd[index];
    const h = hip3Usd[index];
    return n === null || h === null || n + h <= 0 ? null : h / (n + h);
  });
  const nativeMarkets = times.map((time) => left.get(time)?.markets ?? null);
  const hip3Markets = times.map((time) => right.get(time)?.markets ?? null);
  const points: SharePoint[] = shares.flatMap((share, index) => (share === null ? [] : [{ time: times[index], share }]));
  const range = (counts: Array<number | null>): [number, number] | null => {
    const seen = counts.filter((count, index): count is number => count !== null && shares[index] !== null);
    return seen.length ? [Math.min(...seen), Math.max(...seen)] : null;
  };
  const nativeRange = range(nativeMarkets);
  const hip3Range = range(hip3Markets);
  const first = points[0] ?? null;
  const last = points[points.length - 1] ?? null;
  return {
    times,
    shares,
    nativeUsd,
    hip3Usd,
    nativeMarkets,
    hip3Markets,
    present: points.length,
    first,
    last,
    highest: points.length ? points.reduce((best, point) => (point.share > best.share ? point : best)) : null,
    lowest: points.length ? points.reduce((best, point) => (point.share < best.share ? point : best)) : null,
    change: first && last ? last.share - first.share : null,
    markets: nativeRange && hip3Range ? { native: nativeRange, hip3: hip3Range } : null,
  };
}
