import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import { SPOT_MARKETS_BLOCK_SCHEMAS, type SpotBookRow, type SpotBracketRow, type SpotMarkets, type SpotMarketsDayPoint, type SpotMarketsDays, type SpotPairRow, type SpotTokenRef } from "@/services/spot";
import { pairText } from "../shared/labels";
import { newestRead, oldestRead } from "../shared/read-times";

/** The blocks of the answer, by name. */
const BLOCKS = Object.keys(SPOT_MARKETS_BLOCK_SCHEMAS) as Array<keyof typeof SPOT_MARKETS_BLOCK_SCHEMAS>;

/** The most recent read of the page: the top bar's "updated". Null when no block was read. */
export const newestReadAt = (data: SpotMarkets): number | null => newestRead(data, BLOCKS);

/** The oldest read of the page: what the Report is dated by. Null when no block was read. */
export const oldestReadAt = (data: SpotMarkets): number | null => oldestRead(data, BLOCKS);

const sum = <T>(rows: readonly T[], value: (row: T) => number): number => rows.reduce((total, row) => total + value(row), 0);

/* ------------------------------------------------------------------ Volume by pair */

export type DayRange = "7d" | "30d";
export const DAY_RANGES: ReadonlyArray<{ value: DayRange; label: string; days: number }> = [
  { value: "7d", label: "7d", days: 7 },
  { value: "30d", label: "30d", days: 30 },
];

/** How many of the pairs given one by one have a colour of their own in the chart; the others join the grey part. */
const COLOURED_PAIRS = 4;

export const dayTotal = (point: SpotMarketsDayPoint): number => sum(point.series, (value) => value) + point.rest;

export interface PairSeries {
  coin: string;
  name: string;
  /** The place of the pair in the `series` of a point. */
  index: number;
}

/**
 * The pairs drawn in their own colour: the largest over all the days given, in the order given, HYPE/USDC first when it
 * is among them (it keeps the first colour, as on the Overview).
 */
export function colouredPairs(data: SpotMarketsDays): PairSeries[] {
  const top = data.series.slice(0, COLOURED_PAIRS).map((pair, index) => ({ coin: pair.coin, name: pairText(pair), index }));
  return [...top].sort((a, b) => Number(b.name === "HYPE") - Number(a.name === "HYPE"));
}

/** The volume of a day of every pair without a colour. */
export const otherVolume = (point: SpotMarketsDayPoint, coloured: readonly PairSeries[]): number => dayTotal(point) - sum(coloured, (pair) => point.series[pair.index] ?? 0);

export interface DayFacts {
  points: SpotMarketsDayPoint[];
  /** False when some pairs have no candle yet: the figures are those of the pairs held. */
  complete: boolean;
  last: SpotMarketsDayPoint | null;
  /** The day of the window with the most volume. */
  busiest: SpotMarketsDayPoint | null;
  /** The pair with the most volume over the window, and its share of the volume held; null without volume. */
  lead: { name: string; share: number } | null;
}

/** The figures of the volume by day over a window of `days` days, from the newest one back. */
export function dayFacts(data: SpotMarketsDays, days: number): DayFacts {
  const points = data.points.slice(-days);
  const volume = sum(points, dayTotal);
  const perPair = data.series.map((pair, index) => ({ name: pairText(pair), usd: sum(points, (point) => point.series[index] ?? 0) }));
  const lead = perPair.reduce<(typeof perPair)[number] | null>((best, pair) => (best === null || pair.usd > best.usd ? pair : best), null);
  return {
    points,
    complete: data.pairsRead === data.pairsTotal,
    last: points[points.length - 1] ?? null,
    busiest: points.reduce<SpotMarketsDayPoint | null>((best, point) => (best === null || dayTotal(point) > dayTotal(best) ? point : best), null),
    lead: lead && volume > 0 ? { name: lead.name, share: lead.usd / volume } : null,
  };
}

/** True when the days can be drawn: at least one day of at least one pair. */
export const daysDrawable = (data: SpotMarketsDays): boolean => data.pairsRead > 0 && data.points.length > 0;

/* ------------------------------------------------------------------ Pairs by volume */

/** The words of a bracket: `$10M or more`, `$1M to $10M`, `Under $10K`. */
export const bracketLabel = ({ minUsd, maxUsd }: SpotBracketRow): string =>
  maxUsd === null ? `${formatUsdAxis(minUsd)} or more` : minUsd === 0 ? `Under ${formatUsdAxis(maxUsd)}` : `${formatUsdAxis(minUsd)} to ${formatUsdAxis(maxUsd)}`;

/* ------------------------------------------------------------------ Book cost */

export type BookSort = "volume" | "spread" | "cost";

/** Each sort: its word, its column, the way it starts and the words of the two ways. */
export const BOOK_SORTS: Readonly<Record<BookSort, { label: string; value: (row: SpotBookRow) => number | null; dir: SortDir; words: Record<SortDir, string> }>> = {
  volume: { label: "Volume", value: (row) => row.volume24h, dir: "desc", words: { desc: "Most first", asc: "Least first" } },
  spread: { label: "Spread", value: (row) => row.spreadBp, dir: "asc", words: { asc: "Tightest first", desc: "Widest first" } },
  cost: { label: "Cost", value: (row) => row.costBp, dir: "asc", words: { asc: "Cheapest first", desc: "Dearest first" } },
};

export type SortDir = "asc" | "desc";

/** Rows by one value; a row without it stays at the end whatever the way, and equal ones keep the order given (most traded first). */
function sortBy<T>(rows: readonly T[], value: (row: T) => number | string | null, dir: SortDir): T[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return (typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y)) * sign;
  });
}

export const sortBooks = (rows: readonly SpotBookRow[], by: BookSort, dir: SortDir): SpotBookRow[] => sortBy(rows, BOOK_SORTS[by].value, dir);

/* ------------------------------------------------------------------ All pairs */

export type PairSort = "volume" | "change" | "name";

export const PAIR_SORTS: Readonly<Record<PairSort, { label: string; value: (row: SpotPairRow) => number | string | null; dir: SortDir; words: Record<SortDir, string> }>> = {
  volume: { label: "Volume", value: (row) => row.volume24h, dir: "desc", words: { desc: "Most first", asc: "Least first" } },
  change: { label: "24h change", value: (row) => row.change24h, dir: "desc", words: { desc: "Rises first", asc: "Falls first" } },
  name: { label: "Pair", value: (row) => pairText(row), dir: "asc", words: { asc: "A to Z", desc: "Z to A" } },
};

export const sortPairs = (rows: readonly SpotPairRow[], by: PairSort, dir: SortDir): SpotPairRow[] => sortBy(rows, PAIR_SORTS[by].value, dir);

export interface PairFilters {
  q: string;
  /** The index of the quote token; null for every quote. */
  quote: number | null;
  /** The least dollar volume of 24 hours; 0 for any. */
  min: number;
  /** True to list the pairs with no trade in 24 hours too. */
  idle: boolean;
  bridged: boolean;
}

export const NO_PAIR_FILTERS: PairFilters = { q: "", quote: null, min: 0, idle: false, bridged: false };

/** The floors of the volume filter. */
export const VOLUME_FLOORS = [10_000, 100_000, 1_000_000] as const;

/**
 * Whether a pair matches the search: its name (`HYPE/USDC`), the name Hyperliquid gives it (`@107`) or the full name of
 * its base token, which holds the common name of a bridged asset ("Unit Bitcoin").
 */
const matchesText = (row: SpotPairRow, needle: string): boolean => needle === "" || [row.name, row.coin, row.fullName ?? ""].some((text) => text.toLowerCase().includes(needle));

export function filterPairs(rows: readonly SpotPairRow[], { q, quote, min, idle, bridged }: PairFilters): SpotPairRow[] {
  const needle = q.trim().toLowerCase();
  return rows.filter(
    (row) =>
      // A pair of which nothing is known is not called idle: it stays in the list.
      (idle || row.traded !== false) &&
      (quote === null || row.quote.index === quote) &&
      (min === 0 || (row.volume24h !== null && row.volume24h >= min)) &&
      (!bridged || row.bridged === true) &&
      matchesText(row, needle)
  );
}

/** How many idle pairs the other filters would list: the ones the switch hides. */
export const idleMatching = (rows: readonly SpotPairRow[], filters: PairFilters): number => filterPairs(rows, { ...filters, idle: true }).filter((row) => row.traded === false).length;

/** How many filters are set besides the search. */
export const filtersSet = ({ quote, min, idle, bridged }: PairFilters): number => Number(quote !== null) + Number(min > 0) + Number(idle) + Number(bridged);

export interface QuoteTotal {
  token: SpotTokenRef;
  pairs: number;
  traded: number;
  volume: number;
}

/** The quote tokens of the listed pairs, the largest volume first. */
export function quoteTotals(rows: readonly SpotPairRow[]): QuoteTotal[] {
  const totals = new Map<number, QuoteTotal>();
  for (const row of rows) {
    const entry = totals.get(row.quote.index) ?? { token: row.quote, pairs: 0, traded: 0, volume: 0 };
    entry.pairs += 1;
    entry.traded += row.traded === true ? 1 : 0;
    entry.volume += row.volume24h ?? 0;
    totals.set(row.quote.index, entry);
  }
  return [...totals.values()].sort((a, b) => b.volume - a.volume || b.pairs - a.pairs);
}

/** The pairs on bridged assets; `unknown` counts the pairs whose deployer is not read, so the others are a floor. */
export function bridgedTotals(rows: readonly SpotPairRow[]) {
  const bridged = rows.filter((row) => row.bridged === true);
  return { pairs: bridged.length, volume: sum(bridged, (row) => row.volume24h ?? 0), unknown: rows.filter((row) => row.bridged === null).length };
}
