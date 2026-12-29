import type { MarketRow } from "@/services/perps";

/**
 * The spread of one figure (24 h move, funding rate) over the markets of each category, one dot a market. Pure: the
 * rows come from the answer the page already holds.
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
