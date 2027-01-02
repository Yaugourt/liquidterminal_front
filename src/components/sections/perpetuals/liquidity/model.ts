import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidityBand, LiquidityBandBp, LiquidityCost, LiquidityCostRow, LiquidityGroups, LiquidityHistoryHours, LiquidityRow, LiquidityRows, LiquiditySeries, PerpsLiquidity } from "@/services/perps";
import { marketText } from "../shared/labels";

/* ------------------------------------------------------------------ */
/* Choices                                                             */
/* ------------------------------------------------------------------ */

export type Perimeter = "all" | "native" | "hip3";

export const PERIMETERS: ReadonlyArray<{ value: Perimeter; label: string }> = [
  { value: "all", label: "All" },
  { value: "native", label: "Native" },
  { value: "hip3", label: "HIP-3" },
];

/** The sizes of a market order the cost is read for, in the keys of a cost row. */
export type CostSize = "usd10k" | "usd100k" | "usd1m";

export const COST_SIZES: ReadonlyArray<{ value: CostSize; label: string; words: string; usd: number }> = [
  { value: "usd10k", label: "$10K", words: "$10,000", usd: 10_000 },
  { value: "usd100k", label: "$100K", words: "$100,000", usd: 100_000 },
  { value: "usd1m", label: "$1M", words: "$1,000,000", usd: 1_000_000 },
];

export const DEFAULT_BAND: LiquidityBandBp = 50;
export const DEFAULT_COST_SIZE: CostSize = "usd100k";

export const BAND_OPTIONS = ([10, 50, 100] as const).map((bp) => ({ value: String(bp), label: `${bp} bp` }));

export const costSize = (size: CostSize) => COST_SIZES.find((candidate) => candidate.value === size)!;

/** Markets listed on the phone before "See all", and in the Report's tables. */
export const PHONE_CARDS = 10;
export const REPORT_ROWS = 10;
/** Fewer hours than this is a status line, not a chart: three points do not make a line. */
export const MIN_HOURS_TO_DRAW = 6;
/** A depth range is written out when its upper end is at least this share above its lower bound. */
const RANGE_SHOWN_ABOVE = 0.25;

/* ------------------------------------------------------------------ */
/* A market: its book read, and its cost                               */
/* ------------------------------------------------------------------ */

/** A market of the answer: the stored read of its books, and its order cost row (not read for most markets). */
export interface LiquidityMarket {
  id: string;
  name: string;
  dex: string | null;
  row: LiquidityRow;
  cost: LiquidityCostRow | null;
}

/** The rows of the answer joined with their cost rows by market id. */
export function marketsOf(rows: LiquidityRows, cost: LiquidityCost | null): LiquidityMarket[] {
  const costs = new Map((cost?.rows ?? []).map((entry) => [entry.id, entry]));
  return rows.rows.map((row) => ({ id: row.id, name: row.name, dex: row.dex, row, cost: costs.get(row.id) ?? null }));
}

export function inPerimeter(market: LiquidityMarket, perimeter: Perimeter): boolean {
  return perimeter === "all" || (perimeter === "native" ? market.dex === null : market.dex !== null);
}

/** What a search matches: the market's name or its DEX, whatever the case. */
export function matchesQuery(market: LiquidityMarket, query: string): boolean {
  const text = query.trim().toLowerCase();
  return text === "" || market.name.toLowerCase().includes(text) || (market.dex ?? "").toLowerCase().includes(text);
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/* ------------------------------------------------------------------ */
/* Figures of a market                                                 */
/* ------------------------------------------------------------------ */

/** A figure in basis points: always two decimals, the unit is in the heading. */
export const bpText = (value: number | null): string => (value === null ? "" : value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

export const costOf = (market: LiquidityMarket, size: CostSize): number | null => market.cost?.costBps?.[size] ?? null;

export const bandOf = (market: LiquidityMarket, bp: LiquidityBandBp): LiquidityBand => market.row.bands[bp];

/** What a depth within a band is: the lower bound, the most it can hold, and whether the book it comes from is exact. */
export interface DepthReading {
  lowerUsd: number;
  upperUsd: number;
  exact: boolean;
  /** The upper end is far enough above the lower bound to be written out. */
  wide: boolean;
}

/** The depth of both sides within a band, or null when a side is not covered by any book read. */
export function depthReading(band: LiquidityBand): DepthReading | null {
  const { bid, ask } = band;
  if (band.totalUsd === null || bid.upperUsd === null || ask.upperUsd === null) return null;
  const upperUsd = bid.upperUsd + ask.upperUsd;
  const exact = bid.book === "default" && ask.book === "default";
  return { lowerUsd: band.totalUsd, upperUsd, exact, wide: !exact && band.totalUsd > 0 && upperUsd / band.totalUsd - 1 >= RANGE_SHOWN_ABOVE };
}

/** The depth as the table writes it: `$80.2M` when exact, `≥$80.2M` as a lower bound, the range when the books leave a wide gap. */
export function depthText(reading: DepthReading): string {
  if (reading.exact) return formatUsdFigure(reading.lowerUsd);
  return reading.wide ? `${formatUsdFigure(reading.lowerUsd)} to ${formatUsdFigure(reading.upperUsd)}` : `≥${formatUsdFigure(reading.lowerUsd)}`;
}

/** The imbalance of a band as a signed whole percent of the depth: `+11%` more resting on the bid side, `-2%` on the ask side. */
export function imbalanceText(value: number | null): string {
  if (value === null) return "";
  const percent = Math.round(value * 100);
  return percent === 0 ? "0%" : `${percent > 0 ? "+" : ""}${percent}%`;
}

/** The books a band is read from, as a sentence for a tip. */
export function bookWords(band: LiquidityBand): string {
  const grains = new Set([band.bid.book, band.ask.book].filter((book) => book !== null));
  if (grains.size === 0) return "no book reaches this band";
  return grains.size === 1 && grains.has("default") ? "exact book" : "aggregated books (the depth is a lower bound)";
}

/* ------------------------------------------------------------------ */
/* Why a figure is missing                                             */
/* ------------------------------------------------------------------ */

/** What a machine reason of the answer says, for the tip of a dash and for the status lines. */
export function reasonWords(reason: string): string {
  switch (reason) {
    case "LIQUIDITY_COST_EXTENDED_OFF":
      return "The order cost of this market is not read: the paid read is switched off";
    case "LIQUIDITY_COST_NOT_TIER_A":
      return "The order cost is read for the largest markets only";
    case "LIQUIDITY_COST_NOT_READ":
      return "The order cost of this market has not been read yet";
    case "LIQUIDITY_COST_NO_COPY":
      return "No order cost has been read yet";
    case "LIQUIDITY_COST_STALE":
      return "The order cost read is older than expected";
    case "LIQUIDITY_BOOK_EMPTY":
      return "The book is empty";
    case "LIQUIDITY_BOOK_ONE_SIDED":
      return "The book has one side only";
    case "LIQUIDITY_BOOK_INVALID":
      return "The book is not valid (bids and asks cross)";
    case "LIQUIDITY_BAND_NOT_COVERED":
      return "No book read reaches this distance from the mid";
    default:
      return "No figure";
  }
}

/** The reason a market's spread is missing (its book was not usable). */
export const spreadReason = (market: LiquidityMarket): string => (market.row.reasons[0] ? reasonWords(market.row.reasons[0]) : "No spread");

/** The reason a market's depth in a band is missing. */
export const depthReason = (market: LiquidityMarket, bp: LiquidityBandBp): string => {
  const first = market.row.reasons[0];
  if (first) return reasonWords(first);
  return reasonWords(bandOf(market, bp).reason ?? "LIQUIDITY_BAND_NOT_COVERED");
};

/** The reason a market's order cost is missing. */
export const costReason = (market: LiquidityMarket): string => reasonWords(market.cost?.reason ?? "LIQUIDITY_COST_NOT_READ");

/* ------------------------------------------------------------------ */
/* The ribbon                                                          */
/* ------------------------------------------------------------------ */

export interface CostFigure {
  median: number | null;
  native: number | null;
  hip3: number | null;
  /** Markets with a cost for this size, and the markets with a book read it could have been priced for. */
  priced: number;
  of: number;
}

export interface RibbonFigures {
  /** Markets with a read, and the markets the scope names. */
  withRead: number;
  inScope: number;
  spread: { median: number | null; native: number | null; hip3: number | null; widest: LiquidityMarket | null };
  depth: { band: LiquidityBandBp; total: number | null; native: number | null; hip3: number | null; markets: number; exact: boolean; deepest: LiquidityMarket | null };
  cost: Record<CostSize, CostFigure>;
}

const spreadOf = (market: LiquidityMarket) => market.row.spreadBp;

const medianOf = (markets: readonly LiquidityMarket[], value: (market: LiquidityMarket) => number | null): number | null =>
  median(markets.flatMap((market) => {
    const figure = value(market);
    return figure === null ? [] : [figure];
  }));

/** The sum of a band over the DEXs that are not native, or null when none of them has one. */
function hip3Sum(groups: LiquidityGroups, bp: LiquidityBandBp): number | null {
  const sums = groups.byDex.filter((group) => group.key !== "native").flatMap((group) => (group.depthUsd[bp] === null ? [] : [group.depthUsd[bp] as number]));
  return sums.length === 0 ? null : sums.reduce((a, b) => a + b, 0);
}

/**
 * The ribbon's figures. The medians and the widest spread come from the rows; the depth sums come from the back's
 * groups (a sum over the markets that have both sides of the band, so a lower bound where a book is aggregated).
 */
export function ribbonFigures(rows: LiquidityRows, groups: LiquidityGroups | null, markets: readonly LiquidityMarket[], band: LiquidityBandBp = DEFAULT_BAND): RibbonFigures {
  const native = markets.filter((market) => inPerimeter(market, "native"));
  const hip3 = markets.filter((market) => inPerimeter(market, "hip3"));
  const widest = markets.reduce<LiquidityMarket | null>((best, market) => (spreadOf(market) !== null && (best === null || spreadOf(market)! > spreadOf(best)!) ? market : best), null);
  const deepest = markets.reduce<LiquidityMarket | null>((best, market) => ((bandOf(market, band).totalUsd ?? -1) > (best ? (bandOf(best, band).totalUsd ?? -1) : -1) ? market : best), null);
  const entering = markets.filter((market) => bandOf(market, band).totalUsd !== null);
  const costFigure = (size: CostSize): CostFigure => ({
    median: medianOf(markets, (market) => costOf(market, size)),
    native: medianOf(native, (market) => costOf(market, size)),
    hip3: medianOf(hip3, (market) => costOf(market, size)),
    priced: markets.filter((market) => costOf(market, size) !== null).length,
    of: markets.length,
  });
  return {
    withRead: rows.withRead,
    inScope: rows.markets,
    spread: { median: medianOf(markets, spreadOf), native: medianOf(native, spreadOf), hip3: medianOf(hip3, spreadOf), widest },
    depth: {
      band,
      total: groups?.total.depthUsd[band] ?? null,
      native: groups?.byDex.find((group) => group.key === "native")?.depthUsd[band] ?? null,
      hip3: groups ? hip3Sum(groups, band) : null,
      markets: groups?.total.depthMarkets[band] ?? 0,
      exact: entering.every((market) => depthReading(bandOf(market, band))?.exact === true),
      deepest: (deepest && bandOf(deepest, band).totalUsd !== null) ? deepest : null,
    },
    cost: { usd10k: costFigure("usd10k"), usd100k: costFigure("usd100k"), usd1m: costFigure("usd1m") },
  };
}

/** The markets that have a cost for at least one size. */
export const pricedMarkets = (markets: readonly LiquidityMarket[]) => markets.filter((market) => market.cost?.costBps != null);

/* ------------------------------------------------------------------ */
/* Cheapest and costliest                                              */
/* ------------------------------------------------------------------ */

export interface RankLists {
  size: CostSize;
  priced: number;
  of: number;
  cheapest: LiquidityMarket[];
  costliest: LiquidityMarket[];
}

/** Most markets listed at each end. */
const RANK_ENDS = 5;

/**
 * The cheapest and the costliest markets for one order size. Only markets with a cost are ranked (ties by id). Each
 * end takes at most five, and the two ends never share a market: with 8 priced markets it is the 4 cheapest and the
 * 4 costliest.
 */
export function rankLists(markets: readonly LiquidityMarket[], size: CostSize): RankLists {
  const priced = markets.filter((market) => costOf(market, size) !== null).sort((a, b) => costOf(a, size)! - costOf(b, size)! || a.id.localeCompare(b.id));
  const cheapest = priced.slice(0, Math.min(RANK_ENDS, Math.ceil(priced.length / 2)));
  const costliest = priced.slice(priced.length - Math.min(RANK_ENDS, Math.floor(priced.length / 2))).reverse();
  return { size, priced: priced.length, of: markets.length, cheapest, costliest };
}

/** The cost panels need at least this many priced markets to rank anything. */
export const MIN_PRICED_TO_RANK = 2;

/* ------------------------------------------------------------------ */
/* The table                                                           */
/* ------------------------------------------------------------------ */

export type SortKey = "depth" | "spread" | "cost";

export const SORT_OPTIONS: ReadonlyArray<{ value: SortKey; label: string }> = [
  { value: "depth", label: "Depth" },
  { value: "spread", label: "Spread" },
  { value: "cost", label: "Cost" },
];

/** The value a sort key orders the cards by: the largest depth first, the smallest spread and cost first. */
export function sortCards(markets: readonly LiquidityMarket[], key: SortKey, band: LiquidityBandBp, size: CostSize): LiquidityMarket[] {
  const value = (market: LiquidityMarket) => (key === "depth" ? bandOf(market, band).totalUsd : key === "spread" ? market.row.spreadBp : costOf(market, size));
  const sign = key === "depth" ? -1 : 1;
  return markets
    .map((market, index) => ({ market, index, key: value(market) }))
    .sort((a, b) => (a.key === null || b.key === null ? (a.key === null ? (b.key === null ? 0 : 1) : -1) : (a.key - b.key) * sign) || a.index - b.index)
    .map((entry) => entry.market);
}

/** True when no market of the list has a cost: the cost columns have nothing to show and fold away. */
export const noCostAnywhere = (markets: readonly LiquidityMarket[]) => markets.every((market) => market.cost?.costBps == null);

/* ------------------------------------------------------------------ */
/* The history                                                         */
/* ------------------------------------------------------------------ */

export type HistoryMeasure = "spread" | "depth" | "cost";

export const HISTORY_WINDOWS: ReadonlyArray<{ value: LiquidityHistoryHours; label: string; words: string }> = [
  { value: 24, label: "24h", words: "24 hours" },
  { value: 168, label: "7d", words: "7 days" },
  { value: 720, label: "30d", words: "30 days" },
];

export const DEFAULT_HISTORY_HOURS: LiquidityHistoryHours = 168;

export const windowWords = (hours: LiquidityHistoryHours) => HISTORY_WINDOWS.find((window) => window.value === hours)!.words;

const SLIP_KEYS = { usd10k: "slip10kBp", usd100k: "slip100kBp", usd1m: "slip1mBp" } as const;

/** One value per hour of the chosen measure: depth is the bid and the ask together, and an hour missing a side has none. */
export function historyValues(series: LiquiditySeries, measure: HistoryMeasure, band: LiquidityBandBp, size: CostSize): Array<number | null> {
  if (measure === "spread") return series.spreadBp;
  if (measure === "cost") return series[SLIP_KEYS[size]];
  const bid = series[`bid${band}Usd` as "bid10Usd"];
  const ask = series[`ask${band}Usd` as "ask10Usd"];
  return bid.map((value, index) => (value === null || ask[index] === null ? null : value + (ask[index] as number)));
}

/** True when the series has at least one hour of a cost: the Cost measure is offered only then. */
export const hasCostHistory = (series: LiquiditySeries): boolean => series.slip10kBp.some((v) => v !== null) || series.slip100kBp.some((v) => v !== null) || series.slip1mBp.some((v) => v !== null);

export interface TimedValue {
  value: number;
  time: number;
}

export interface HistoryFigures {
  values: Array<number | null>;
  times: number[];
  median: number | null;
  last: TimedValue | null;
  highest: TimedValue | null;
  lowest: TimedValue | null;
  present: number;
  windowHours: number;
}

/** The figures over the window: the median, the last hour and the highest and lowest hour (the latest hour wins a tie). */
export function historyFigures(series: LiquiditySeries, values: Array<number | null>): HistoryFigures {
  const timed: TimedValue[] = [];
  values.forEach((value, index) => {
    if (value !== null) timed.push({ value, time: series.times[index] });
  });
  const extreme = (better: (a: number, b: number) => boolean) => timed.reduce<TimedValue | null>((best, point) => (best === null || better(point.value, best.value) ? point : best), null);
  return {
    values,
    times: series.times,
    median: median(timed.map((point) => point.value)),
    last: timed.at(-1) ?? null,
    highest: extreme((a, b) => a >= b),
    lowest: extreme((a, b) => a <= b),
    present: timed.length,
    windowHours: values.length,
  };
}

/** The marks of the time axis: every 6 hours for 24 hours, then a UTC midnight each day, every 5th day for 30 days. */
export function historyMarks(times: readonly number[], hours: LiquidityHistoryHours): Array<{ index: number; time: number; clock: boolean }> {
  if (hours === 24) return times.flatMap((time, index) => (new Date(time).getUTCHours() % 6 === 0 ? [{ index, time, clock: true }] : []));
  const midnights = times.flatMap((time, index) => (new Date(time).getUTCHours() === 0 ? [{ index, time, clock: false }] : []));
  const step = hours <= 168 ? 1 : 5;
  return midnights.filter((_, position) => position % step === 0);
}

/** The codes a history block carries while the hourly table is young. */
export const historyIsWarming = (reasons: readonly string[]) => reasons.includes("LIQUIDITY_HISTORY_WARMING");

/* ------------------------------------------------------------------ */
/* Page-level                                                          */
/* ------------------------------------------------------------------ */

/** The most recent read of the page's blocks, for the top bar's "updated". */
export function newestRead(answer: PerpsLiquidity): number {
  return Math.max(answer.updatedAt, ...[answer.rows, answer.groups, answer.cost].flatMap((block) => (block.readAt === null ? [] : [block.readAt])));
}

/** The oldest read of the page's blocks. */
export function oldestRead(answer: PerpsLiquidity): number | null {
  const times = [answer.rows, answer.groups, answer.cost].flatMap((block) => (block.readAt === null ? [] : [block.readAt]));
  return times.length === 0 ? null : Math.min(...times);
}

/** The market the history opens on when the address names none: the deepest one with a read, normally BTC. */
export function defaultHistoryMarket(markets: readonly LiquidityMarket[]): string | null {
  return (markets.find((market) => market.id === "BTC") ?? markets[0])?.id ?? null;
}

/** A market id as the list spells it, from what the address says (any case), or null when the list has no such market. */
export function matchMarket(markets: readonly LiquidityMarket[], wanted: string | null): string | null {
  if (!wanted) return null;
  return markets.find((market) => market.id.toLowerCase() === wanted.toLowerCase())?.id ?? null;
}

/** The label of a market in a select or a sentence. */
export const marketLabel = (market: LiquidityMarket) => marketText(market.id);

/** What the history panel is set on: one market, one window, one measure (with its band or size). */
export interface HistorySelection {
  market: string;
  hours: LiquidityHistoryHours;
  measure: HistoryMeasure;
  band: LiquidityBandBp;
  size: CostSize;
}
