import type { SpotMarketsBreadth, SpotMarketsBreadthPoint } from "@/services/spot";

/** The pure figures of the breadth by day. Only types are imported, so the contract script runs it as it is. */

/** The days compared: the last 30 against the 30 before. */
export const BREADTH_HALF = 30;
/** A half with fewer days read than this is not compared. */
const HALF_MIN_DAYS = 20;
/** A mark of the time axis every so many days, counted back from the newest. */
const MARK_EVERY_DAYS = 15;

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export interface HalfFacts {
  pairsAbove: number;
  topShare: number;
}

/** The median day of a half, each figure on its own; null when too few of its days are read. */
function halfFacts(points: readonly SpotMarketsBreadthPoint[]): HalfFacts | null {
  const above = points.flatMap((point) => point.pairsAbove ?? []);
  const shares = points.flatMap((point) => point.topShare ?? []);
  const pairsAbove = median(above);
  const topShare = median(shares);
  return above.length >= HALF_MIN_DAYS && shares.length >= HALF_MIN_DAYS && pairsAbove !== null && topShare !== null ? { pairsAbove, topShare } : null;
}

export interface BreadthFacts {
  /** False when some pairs have no candle yet: a count is then a floor. */
  complete: boolean;
  /** The newest day with figures. */
  last: { at: number; pairsAbove: number; topShare: number } | null;
  /** The median day of the last 30 and of the 30 before; both or neither. */
  halves: { recent: HalfFacts; before: HalfFacts } | null;
  /** Days with no figure. */
  unread: number;
}

export function breadthFacts(data: SpotMarketsBreadth): BreadthFacts {
  const read = data.points.filter((point): point is { at: number; pairsAbove: number; topShare: number } => point.pairsAbove !== null && point.topShare !== null);
  const recent = halfFacts(data.points.slice(-BREADTH_HALF));
  const before = halfFacts(data.points.slice(-2 * BREADTH_HALF, -BREADTH_HALF));
  return {
    complete: data.pairsRead === data.pairsTotal,
    last: read[read.length - 1] ?? null,
    halves: recent && before ? { recent, before } : null,
    unread: data.points.length - read.length,
  };
}

/** The slots of the time axis that carry a date: the newest one and every 15th before it. */
export const breadthMarks = (count: number): number[] => Array.from({ length: Math.ceil(count / MARK_EVERY_DAYS) }, (_, i) => count - 1 - i * MARK_EVERY_DAYS).reverse();
