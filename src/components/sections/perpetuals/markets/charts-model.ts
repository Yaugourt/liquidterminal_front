import type { MarketRow } from "@/services/perps";

/**
 * The charts of the Markets tab: the spread of one figure (24 h move, funding rate) over the markets of each category,
 * one dot a market, and how much of the volume a few markets make. Pure: the rows come from the answer the page already
 * holds.
 */

/** A category with fewer markets than this gets no lane of its own: it joins the other small ones. */
export const LANE_MIN_MARKETS = 5;
/** Under this many markets there is no spread to draw. */
export const SPREAD_MIN_MARKETS = 5;
/** The lane of the small categories. Not "other", which is a category of its own. */
export const SMALL_LANE = "small";
/** The annual funding rate, in percent, a market shows while its premium is small (0.00125% an hour x 8,760). */
export const BASE_RATE_YR = 10.95;

export interface SpreadPoint {
  id: string;
  value: number;
  volumeUsd: number;
}

export interface SpreadLane {
  /** A category key, or `SMALL_LANE`. */
  key: string;
  /** The categories in the lane: more than one only for the small ones. */
  categories: string[];
  points: SpreadPoint[];
  median: number;
}

export interface Spread {
  /** Most markets first, the small categories last. */
  lanes: SpreadLane[];
  /** Markets drawn. */
  markets: number;
  /** Markets left out: under the volume floor (or with no volume). */
  under: number;
  /** Markets above the floor left out because they have no figure. */
  missing: number;
  /** The median of every market drawn. */
  median: number | null;
  domain: [number, number];
  /** Markets outside the scale, drawn on its edge. */
  past: number;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The value a share `q` of the sorted list is under, between its two neighbours. */
function quantile(sorted: readonly number[], q: number): number {
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.ceil(at)] - sorted[low]) * (at - low);
}

/** 1, 2, 2.5, 5 or 10 times a power of ten, at least `raw`. */
function roundStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) * power;
}

/**
 * The scale of a set of dots that a few far values would crush: it stops one and a half middle spreads (the distance
 * between the lower and upper quartile) past the quartiles, or at the last value if that is nearer, always holds zero,
 * and ends on round figures. What lies past it is drawn on its edge and counted.
 */
export function dotDomain(values: readonly number[]): [number, number] {
  if (values.length === 0) return [-1, 1];
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const reach = 1.5 * (q3 - q1);
  // With the two quartiles equal there is no spread to measure: the scale then holds every value.
  const low = Math.min(0, reach > 0 ? Math.max(sorted[0], q1 - reach) : sorted[0]);
  const high = Math.max(0, reach > 0 ? Math.min(sorted[sorted.length - 1], q3 + reach) : sorted[sorted.length - 1]);
  if (high <= low) return [-1, 1];
  const step = roundStep((high - low) / 5);
  return [Math.floor(low / step) * step, Math.ceil(high / step) * step];
}

export const pastScale = (values: readonly number[], domain: readonly [number, number]) => values.filter((value) => value < domain[0] || value > domain[1]).length;

/** The spread of `pick` over the markets with `floorUsd` of 24 h volume or more, a lane a category. */
export function categorySpread(rows: readonly MarketRow[], pick: (row: MarketRow) => number | null, floorUsd: number): Spread {
  const above = rows.filter((row) => row.volume24hUsd !== null && row.volume24hUsd >= floorUsd);
  const byCategory = new Map<string, SpreadPoint[]>();
  let missing = 0;
  for (const row of above) {
    const value = pick(row);
    if (value === null) {
      missing += 1;
      continue;
    }
    const key = row.category ?? "other";
    const points = byCategory.get(key) ?? [];
    points.push({ id: row.id, value, volumeUsd: row.volume24hUsd as number });
    byCategory.set(key, points);
  }

  const laneOf = (key: string, categories: string[], points: SpreadPoint[]): SpreadLane => ({ key, categories, points, median: median(points.map((point) => point.value)) as number });
  const groups = [...byCategory].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const large = groups.filter(([, points]) => points.length >= LANE_MIN_MARKETS);
  const small = groups.filter(([, points]) => points.length < LANE_MIN_MARKETS);
  const lanes = large.map(([key, points]) => laneOf(key, [key], points));
  // One small category alone keeps its own name.
  if (small.length === 1) lanes.push(laneOf(small[0][0], [small[0][0]], small[0][1]));
  else if (small.length > 1) lanes.push(laneOf(SMALL_LANE, small.map(([key]) => key), small.flatMap(([, points]) => points)));

  const values = lanes.flatMap((lane) => lane.points.map((point) => point.value));
  const domain = dotDomain(values);
  return { lanes, markets: values.length, under: rows.length - above.length, missing, median: median(values), domain, past: pastScale(values, domain) };
}

export interface Bracket {
  label: string;
  markets: MarketRow[];
  volumeUsd: number | null;
}

const BRACKETS: ReadonlyArray<readonly [number, number, string]> = [
  [1e9, Infinity, "$1B or more"],
  [1e8, 1e9, "$100M to $1B"],
  [1e7, 1e8, "$10M to $100M"],
  [1e6, 1e7, "$1M to $10M"],
  [0, 1e6, "Under $1M"],
];

const volumeSum = (rows: readonly MarketRow[]) => rows.reduce((sum, row) => sum + (row.volume24hUsd ?? 0), 0);

/** The markets by size of 24 h volume, in five brackets; each market counts once. A market with no volume is in none. */
export function brackets(rows: readonly MarketRow[]): Bracket[] {
  return BRACKETS.map(([low, high, label]) => {
    const markets = rows.filter((row) => row.volume24hUsd !== null && row.volume24hUsd >= low && row.volume24hUsd < high).sort((a, b) => (b.volume24hUsd as number) - (a.volume24hUsd as number));
    return { label, markets, volumeUsd: markets.length > 0 ? volumeSum(markets) : null };
  });
}

export interface VolumeBracket {
  label: string;
  markets: number;
  /** Its part of the markets that have a 24 h volume, 0 to 1. */
  marketShare: number;
  volumeUsd: number;
  /** Its part of the 24 h volume, 0 to 1. */
  volumeShare: number;
  /** Its three largest markets by volume. */
  largest: string[];
}

export interface VolumeSpread {
  /** The largest bracket first, the five of them. */
  brackets: VolumeBracket[];
  /** Markets with a 24 h volume, and those with none, left out. */
  markets: number;
  missing: number;
  totalUsd: number;
  /** The fewest markets, largest first, that make half of the volume. */
  half: number;
  /** The part of the volume the ten largest markets make. */
  tenShare: number;
}

/** How the 24 h volume is split between the markets. `null` when no market traded. */
export function volumeSpread(rows: readonly MarketRow[]): VolumeSpread | null {
  const sorted = rows.filter((row) => row.volume24hUsd !== null).sort((a, b) => (b.volume24hUsd as number) - (a.volume24hUsd as number));
  const volumes = sorted.map((row) => row.volume24hUsd as number);
  const totalUsd = volumeSum(sorted);
  if (!(totalUsd > 0)) return null;
  let half = 0;
  for (let held = 0; held < totalUsd / 2; half += 1) held += volumes[half];
  return {
    brackets: brackets(rows).map((bracket) => ({
      label: bracket.label,
      markets: bracket.markets.length,
      marketShare: bracket.markets.length / sorted.length,
      volumeUsd: bracket.volumeUsd ?? 0,
      volumeShare: (bracket.volumeUsd ?? 0) / totalUsd,
      largest: bracket.markets.slice(0, 3).map((row) => row.id),
    })),
    markets: sorted.length,
    missing: rows.length - sorted.length,
    totalUsd,
    half,
    tenShare: volumes.slice(0, 10).reduce((sum, value) => sum + value, 0) / totalUsd,
  };
}
