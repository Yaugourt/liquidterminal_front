import type { Hip3DexMarketRow } from "@/services/hip3";
import { medianOf } from "../shared/turnover";

/**
 * The pure model of the charts of one DEX's page, all from the market rows the page already holds. Only live markets are
 * in them: a halted one has no price, no funding and a volume of 0 by construction.
 */

/** Under this many live markets the table says it all. */
export const MIN_LIVE_MARKETS = 5;

/** The part of the values the scale of the dots holds: the rest is held at its edges and counted. */
const HELD = 0.9;

export type DotMeasure = "gapBp" | "fundingYr";

export interface MarketDot {
  id: string;
  name: string;
  value: number;
  volumeUsd: number | null;
  oiUsd: number | null;
}

export interface MarketLane {
  category: string;
  points: MarketDot[];
  median: number;
}

export interface MarketLanes {
  /** One lane a category, the one with most markets first. */
  lanes: MarketLane[];
  domain: [number, number];
  /** Markets drawn, and how many of them are past the scale. */
  drawn: number;
  past: number;
  /** Live markets with no value for this measure. */
  missing: number;
  above: number;
  below: number;
  median: number;
  /** The market furthest from zero. */
  widest: MarketDot;
}

/** The first round number at or above `value`. */
export function roundUp(value: number): number {
  if (value <= 0) return 1;
  const base = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((candidate) => candidate * base >= value * (1 - 1e-9)) ?? 10;
  return step * base;
}

/** The scale of signed values around zero: round, holding nine markets in ten, all of them when those are all at zero. */
export function symmetricEdge(values: readonly number[]): number {
  const sizes = values.map(Math.abs).sort((a, b) => a - b);
  if (sizes.length === 0) return 1;
  const held = sizes[Math.ceil(HELD * sizes.length) - 1];
  return roundUp(held > 0 ? held : sizes[sizes.length - 1]);
}

/** Null under `MIN_LIVE_MARKETS` live markets with a value. */
export function marketLanes(rows: readonly Hip3DexMarketRow[], measure: DotMeasure): MarketLanes | null {
  const live = rows.filter((row) => row.status === "live");
  const dots = live.flatMap((row) => {
    const value = row[measure];
    return value === null ? [] : [{ category: row.category ?? "other", dot: { id: row.id, name: row.name, value, volumeUsd: row.volumeUsd, oiUsd: row.oiUsd } }];
  });
  if (dots.length < MIN_LIVE_MARKETS) return null;
  const groups = new Map<string, MarketDot[]>();
  for (const { category, dot } of dots) groups.set(category, [...(groups.get(category) ?? []), dot]);
  const lanes = [...groups]
    .map(([category, points]) => ({ category, points, median: medianOf(points.map((point) => point.value)) as number }))
    .sort((a, b) => b.points.length - a.points.length || a.category.localeCompare(b.category));
  const values = dots.map((entry) => entry.dot.value);
  const edge = symmetricEdge(values);
  return {
    lanes,
    domain: [-edge, edge],
    drawn: dots.length,
    past: values.filter((value) => Math.abs(value) > edge).length,
    missing: live.length - dots.length,
    above: values.filter((value) => value > 0).length,
    below: values.filter((value) => value < 0).length,
    median: medianOf(values) as number,
    widest: dots.reduce((best, entry) => (Math.abs(entry.dot.value) > Math.abs(best.value) ? entry.dot : best), dots[0].dot),
  };
}

export interface Ranked {
  /** The name of the market at each rank, largest first. */
  names: string[];
  /** The part of the total held by the N largest, one entry a rank. */
  cumulative: number[];
  /** How many of the largest markets make half of the total. */
  half: number;
}

export interface Concentration {
  volume: Ranked;
  oi: Ranked;
  /** Live markets ranked. */
  markets: number;
}

function ranked(rows: readonly Hip3DexMarketRow[], measure: "volumeUsd" | "oiUsd"): Ranked | null {
  const sorted = rows.flatMap((row) => (row[measure] === null ? [] : [{ name: row.name, value: row[measure] as number }])).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  const total = sorted.reduce((sum, entry) => sum + entry.value, 0);
  if (sorted.length < MIN_LIVE_MARKETS || total <= 0) return null;
  let running = 0;
  const cumulative = sorted.map((entry) => (running += entry.value) / total);
  return { names: sorted.map((entry) => entry.name), cumulative, half: cumulative.findIndex((share) => share >= 0.5 - 1e-12) + 1 };
}

/** Each measure ranked by its own figure. Null under `MIN_LIVE_MARKETS` live markets, or with nothing traded or open. */
export function concentration(rows: readonly Hip3DexMarketRow[]): Concentration | null {
  const live = rows.filter((row) => row.status === "live");
  const volume = ranked(live, "volumeUsd");
  const oi = ranked(live, "oiUsd");
  return volume && oi ? { volume, oi, markets: Math.max(volume.cumulative.length, oi.cumulative.length) } : null;
}

/** The ranks the axis marks: the first, then every round step, about six of them. A rank is whole, so the step is too. */
export function rankMarks(markets: number): Array<{ index: number; label: string }> {
  const step = Math.max(1, Math.ceil(roundUp(markets / 6)));
  const ranks = [1, ...Array.from({ length: Math.floor(markets / step) }, (_, at) => (at + 1) * step).filter((rank) => rank > 1)];
  return ranks.map((rank) => ({ index: rank - 1, label: `#${rank}` }));
}
