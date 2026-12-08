import type { MarketRow, WeightedStats } from "@/services/perps";
import { categoryLabel, marketText } from "../shared/labels";

/**
 * Every figure of the Markets tab, worked out from the rows of `GET /perps/markets` and nothing else:
 * sums, counts, shares, volume weighted moves. Pure and typed, so a component only draws what is here.
 * Every row of the answer is a tradable market (delisted and halted ones are not in it).
 *
 * A figure with no input is `null`, never 0: a sum skips the rows that miss the field, and is `null`
 * when none has it.
 */

/** A market needs this much 24 h volume (dollars) to enter a price move: a smaller one would lead the lists on a few trades. */
export const MOVE_FLOOR_USD = 1_000_000;
/** Length of each list of the largest gains and drops. */
export const MOVERS_LIST_SIZE = 10;
/** The HIP-3 markets that use the most of their cap, listed after the markets at their cap. */
export const CAP_LIST_USED = 8;
/** Rows the table of the screen shows before "Show all"; the Report lists this many of the largest markets. */
export const REPORT_MARKETS = 25;
/** The category the backend gives a market it has no category for. */
const OTHER_CATEGORY = "other";

const isHip3 = (row: MarketRow) => row.dex !== null;

/** The sum of a field over the rows that have it; `null` when none does. */
export function sumOf(rows: readonly MarketRow[], pick: (row: MarketRow) => number | null): number | null {
  let total: number | null = null;
  for (const row of rows) {
    const value = pick(row);
    if (value !== null) total = (total ?? 0) + value;
  }
  return total;
}

/** A part over its whole, as a fraction; `null` when either is missing or the whole is 0. */
export function fractionOf(part: number | null, whole: number | null): number | null {
  return part === null || whole === null || whole === 0 ? null : part / whole;
}

const volumeOf = (row: MarketRow) => row.volume24hUsd;
const oiOf = (row: MarketRow) => row.oiUsd;

/* ------------------------------------------------------------------ */
/* Weighted statistics                                                 */
/* ------------------------------------------------------------------ */

interface WeightedSample {
  id: string;
  value: number;
  weight: number;
}

const NO_STATS: WeightedStats = { n: 0, avg: null, med: null, flip: false, influencer: null, head: null, headKind: null };

/**
 * Weighted average, weighted median and the leave-one-out test that decides which of the two leads (the
 * headline rule of the data design system): when removing one market flips the sign of the average, or
 * moves it by more than half its size, the median leads. All `null` when the weights add up to nothing.
 */
export function weightedStats(samples: readonly WeightedSample[]): WeightedStats {
  const total = samples.reduce((sum, sample) => sum + sample.weight, 0);
  if (samples.length === 0 || !(total > 0)) return NO_STATS;
  const avg = samples.reduce((sum, sample) => sum + sample.value * sample.weight, 0) / total;

  // The median: the first value, in ascending order, where the weight reaches half the total.
  const ascending = [...samples].sort((a, b) => a.value - b.value);
  let med = ascending[ascending.length - 1].value;
  let cumulative = 0;
  for (const sample of ascending) {
    cumulative += sample.weight;
    if (cumulative >= total / 2) {
      med = sample.value;
      break;
    }
  }

  // The market whose removal moves the average most, and the average without it.
  let influencer: WeightedStats["influencer"] = null;
  let largestShift = -1;
  for (const sample of samples) {
    const rest = total - sample.weight;
    if (rest <= 0) continue;
    const without = (avg * total - sample.value * sample.weight) / rest;
    if (Math.abs(without - avg) > largestShift) {
      largestShift = Math.abs(without - avg);
      influencer = { id: sample.id, without };
    }
  }
  const flip = influencer !== null && (Math.sign(influencer.without) !== Math.sign(avg) || Math.abs(influencer.without - avg) > Math.abs(avg) / 2);
  return { n: samples.length, avg, med, flip, influencer, head: flip ? med : avg, headKind: flip ? "med" : "avg" };
}

/* ------------------------------------------------------------------ */
/* The size of the list                                                */
/* ------------------------------------------------------------------ */

/** A total and its native and HIP-3 parts. */
export interface Split {
  total: number | null;
  native: number | null;
  hip3: number | null;
}

const splitOf = (rows: readonly MarketRow[], pick: (row: MarketRow) => number | null): Split => {
  const native = sumOf(rows.filter((row) => !isHip3(row)), pick);
  const hip3 = sumOf(rows.filter(isHip3), pick);
  return { total: sumOf(rows, pick), native, hip3 };
};

export interface Glance {
  markets: { total: number; native: number; hip3: number };
  volume: Split;
  oi: Split;
  /** Markets with the floor of volume or more, and the others. */
  active: { atLeast: number; under: number };
  /** Markets Hyperliquid lists at their open interest cap. `null` while the caps were not read. */
  atCap: { total: number; native: number; hip3: number } | null;
}

/** The ribbon: how many markets, how much they trade and hold, how many are active and how many sit at their cap. */
export function glance(rows: readonly MarketRow[], capsRead: boolean): Glance {
  const native = rows.filter((row) => !isHip3(row)).length;
  const active = rows.filter((row) => (row.volume24hUsd ?? 0) >= MOVE_FLOOR_USD).length;
  const atCap = rows.filter((row) => row.atCap === true);
  return {
    markets: { total: rows.length, native, hip3: rows.length - native },
    volume: splitOf(rows, volumeOf),
    oi: splitOf(rows, oiOf),
    active: { atLeast: active, under: rows.length - active },
    atCap: capsRead ? { total: atCap.length, native: atCap.filter((row) => !isHip3(row)).length, hip3: atCap.filter(isHip3).length } : null,
  };
}

/* ------------------------------------------------------------------ */
/* Price moves                                                         */
/* ------------------------------------------------------------------ */

export interface GroupMove {
  markets: number;
  /** What leads for this group: its average, or its median when one market decides the average. */
  head: number | null;
}

export interface Moves {
  /** Markets that count: the floor of volume and a 24 h change. */
  markets: number;
  up: number;
  down: number;
  all: WeightedStats;
  native: GroupMove;
  hip3: GroupMove;
  gainers: MarketRow[];
  losers: MarketRow[];
}

const moveSample = (row: MarketRow): WeightedSample => ({ id: row.id, value: row.chg24h as number, weight: row.volume24hUsd as number });

/** The markets a price move counts: the floor of 24 h volume and a 24 h change. */
export const movesOf = (rows: readonly MarketRow[]) => rows.filter((row) => row.chg24h !== null && row.volume24hUsd !== null && row.volume24hUsd >= MOVE_FLOOR_USD);

/** The 24 h move of the markets above the floor, weighted by volume, its breadth, and the largest gains and drops. */
export function moves(rows: readonly MarketRow[]): Moves {
  const counted = movesOf(rows);
  const group = (list: readonly MarketRow[]): GroupMove => ({ markets: list.length, head: weightedStats(list.map(moveSample)).head });
  // Largest change first; equal changes keep the larger market first, then the id, so the lists never shuffle between reads.
  const byChange = [...counted].sort((a, b) => (b.chg24h as number) - (a.chg24h as number) || (b.volume24hUsd as number) - (a.volume24hUsd as number) || a.id.localeCompare(b.id));
  return {
    markets: counted.length,
    up: counted.filter((row) => (row.chg24h as number) > 0).length,
    down: counted.filter((row) => (row.chg24h as number) < 0).length,
    all: weightedStats(counted.map(moveSample)),
    native: group(counted.filter((row) => !isHip3(row))),
    hip3: group(counted.filter(isHip3)),
    gainers: byChange.slice(0, MOVERS_LIST_SIZE),
    losers: byChange.slice(-MOVERS_LIST_SIZE).reverse(),
  };
}

/* ------------------------------------------------------------------ */
/* Open interest caps                                                  */
/* ------------------------------------------------------------------ */

export interface CapRows {
  /** Markets listed at their cap, the largest by volume first. */
  at: MarketRow[];
  /** HIP-3 markets with a cap in dollars that are not at it, the one that uses most of it first. */
  used: MarketRow[];
  /** The panel's list: the markets at their cap, then the `CAP_LIST_USED` closest. */
  list: MarketRow[];
  /** HIP-3 markets that use half of their cap or more. */
  aboveHalf: number;
}

/** The markets at their open interest cap, and the HIP-3 markets that come closest to theirs. */
export function capRows(rows: readonly MarketRow[]): CapRows {
  const at = rows.filter((row) => row.atCap === true).sort((a, b) => (b.volume24hUsd ?? 0) - (a.volume24hUsd ?? 0) || a.id.localeCompare(b.id));
  const used = rows.filter((row) => row.atCap !== true && row.capUsedPct !== null).sort((a, b) => (b.capUsedPct as number) - (a.capUsedPct as number) || a.id.localeCompare(b.id));
  return { at, used, list: [...at, ...used.slice(0, CAP_LIST_USED)], aboveHalf: used.filter((row) => (row.capUsedPct as number) >= 50).length };
}

/* ------------------------------------------------------------------ */
/* Categories and leverage                                             */
/* ------------------------------------------------------------------ */

export interface CategoryFacts {
  key: string;
  markets: number;
  volumeUsd: number | null;
  nativeVolumeUsd: number | null;
  hip3VolumeUsd: number | null;
  oiUsd: number | null;
  /** The volume weighted 24 h move of the category's markets above the floor; `null` when none is. */
  move: number | null;
}

export interface Categories {
  /** Largest volume first. */
  list: CategoryFacts[];
  totalVolumeUsd: number | null;
  /** Every category but `crypto`. */
  outside: { markets: number; volumeUsd: number | null; share: number | null; largest: CategoryFacts | null };
}

/** The volume, open interest and move of each category. A market with no category sits in `other`. */
export function categories(rows: readonly MarketRow[]): Categories {
  const byKey = new Map<string, MarketRow[]>();
  for (const row of rows) {
    const key = row.category ?? OTHER_CATEGORY;
    byKey.set(key, [...(byKey.get(key) ?? []), row]);
  }
  const list = [...byKey].map(([key, members]): CategoryFacts => {
    const split = splitOf(members, volumeOf);
    return {
      key,
      markets: members.length,
      volumeUsd: split.total,
      nativeVolumeUsd: split.native,
      hip3VolumeUsd: split.hip3,
      oiUsd: sumOf(members, oiOf),
      move: weightedStats(movesOf(members).map(moveSample)).avg,
    };
  });
  list.sort((a, b) => (b.volumeUsd ?? -1) - (a.volumeUsd ?? -1) || a.key.localeCompare(b.key));
  const outside = list.filter((category) => category.key !== "crypto");
  const outsideVolume = sumOf(rows.filter((row) => (row.category ?? OTHER_CATEGORY) !== "crypto"), volumeOf);
  const totalVolumeUsd = sumOf(rows, volumeOf);
  return {
    list,
    totalVolumeUsd,
    outside: { markets: outside.reduce((sum, category) => sum + category.markets, 0), volumeUsd: outsideVolume, share: fractionOf(outsideVolume, totalVolumeUsd), largest: outside[0] ?? null },
  };
}

export interface LeverageFacts {
  leverage: number;
  markets: number;
  native: number;
  hip3: number;
  volumeUsd: number | null;
  nativeVolumeUsd: number | null;
  hip3VolumeUsd: number | null;
  oiUsd: number | null;
  /** The market with the most volume at this leverage. */
  top: MarketRow;
}

export interface Leverage {
  /** Highest leverage first. */
  list: LeverageFacts[];
  /** The limit most markets have; the highest of them on a tie. */
  mostCommon: LeverageFacts | null;
  highest: LeverageFacts | null;
  /** Markets that carry a maximum leverage. */
  markets: number;
}

/** The markets grouped by the highest leverage Hyperliquid allows on them. */
export function leverage(rows: readonly MarketRow[]): Leverage {
  const byLeverage = new Map<number, MarketRow[]>();
  for (const row of rows) {
    if (row.maxLeverage !== null) byLeverage.set(row.maxLeverage, [...(byLeverage.get(row.maxLeverage) ?? []), row]);
  }
  const list = [...byLeverage].map(([level, members]): LeverageFacts => {
    const split = splitOf(members, volumeOf);
    const top = members.reduce((best, row) => ((row.volume24hUsd ?? -1) > (best.volume24hUsd ?? -1) ? row : best));
    return {
      leverage: level,
      markets: members.length,
      native: members.filter((row) => !isHip3(row)).length,
      hip3: members.filter(isHip3).length,
      volumeUsd: split.total,
      nativeVolumeUsd: split.native,
      hip3VolumeUsd: split.hip3,
      oiUsd: sumOf(members, oiOf),
      top,
    };
  });
  list.sort((a, b) => b.leverage - a.leverage);
  const mostCommon = list.reduce<LeverageFacts | null>((best, level) => (best === null || level.markets > best.markets ? level : best), null);
  return { list, mostCommon, highest: list[0] ?? null, markets: list.reduce((sum, level) => sum + level.markets, 0) };
}

/* ------------------------------------------------------------------ */
/* The full table: perimeter, filters, search                          */
/* ------------------------------------------------------------------ */

export type Scope = "all" | "native" | "hip3";

export interface TableFilters {
  scope: Scope;
  /** One HIP-3 DEX, or "" for every one. */
  dex: string;
  /** One category key, or "" for every one. */
  category: string;
  /** What the visitor typed: matched against the name, the DEX and the category, whatever the case. */
  query: string;
}

export const NO_FILTERS: TableFilters = { scope: "all", dex: "", category: "", query: "" };

/** The rows a set of filters keeps. */
export function filterMarkets(rows: readonly MarketRow[], filters: TableFilters): MarketRow[] {
  const query = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if ((filters.scope === "native" && isHip3(row)) || (filters.scope === "hip3" && !isHip3(row))) return false;
    if (filters.dex !== "" && row.dex !== filters.dex) return false;
    if (filters.category !== "" && (row.category ?? OTHER_CATEGORY) !== filters.category) return false;
    return query === "" || [row.name, row.dex ?? "", categoryLabel(row.category ?? OTHER_CATEGORY)].some((text) => text.toLowerCase().includes(query));
  });
}

export interface FilterChoice {
  value: string;
  label: string;
  markets: number;
}

/** The DEX and the categories a visitor can pick, each with its number of markets, the largest first. */
export function filterChoices(rows: readonly MarketRow[]): { dexes: FilterChoice[]; categories: FilterChoice[] } {
  const count = (keys: readonly string[]): Map<string, number> => keys.reduce((map, key) => map.set(key, (map.get(key) ?? 0) + 1), new Map<string, number>());
  const choices = (counted: Map<string, number>, label: (key: string) => string): FilterChoice[] =>
    [...counted].map(([value, markets]) => ({ value, label: label(value), markets })).sort((a, b) => b.markets - a.markets || a.label.localeCompare(b.label));
  return {
    dexes: choices(count(rows.flatMap((row) => (row.dex === null ? [] : [row.dex]))), (key) => key),
    categories: choices(count(rows.map((row) => row.category ?? OTHER_CATEGORY)), categoryLabel),
  };
}

/* ------------------------------------------------------------------ */
/* Report facts                                                        */
/* ------------------------------------------------------------------ */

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

/** The markets by size of 24 h volume, in five brackets; each market counts once. A market with no volume is in none. */
export function brackets(rows: readonly MarketRow[]): Bracket[] {
  return BRACKETS.map(([low, high, label]) => {
    const markets = rows.filter((row) => row.volume24hUsd !== null && row.volume24hUsd >= low && row.volume24hUsd < high).sort((a, b) => (b.volume24hUsd as number) - (a.volume24hUsd as number));
    return { label, markets, volumeUsd: sumOf(markets, volumeOf) };
  });
}

/** The markets with the most 24 h volume first (equal volumes by id, so the order is the same at every read). */
export const byVolume = (rows: readonly MarketRow[]) => [...rows].sort((a, b) => (b.volume24hUsd ?? -1) - (a.volume24hUsd ?? -1) || a.id.localeCompare(b.id));

/** The names of markets in a sentence: `BTC, ETH and SOL`. */
export function joinNames(ids: readonly string[]): string {
  const names = ids.map(marketText);
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
