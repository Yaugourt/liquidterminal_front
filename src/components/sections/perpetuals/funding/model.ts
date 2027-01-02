import type {
  FundingAverageCell,
  FundingAverages,
  FundingBasis,
  FundingCutRow,
  FundingCuts,
  FundingFlipRow,
  FundingFlips,
  FundingHeadline,
  FundingPair,
  FundingPaid,
  FundingWindow,
  GroupStats,
  PerpsFunding,
} from "@/services/perps";
import { fractionOf } from "../shared/figures";
import { categoryLabel } from "../shared/labels";

/**
 * Every figure of the Funding tab, worked out from the blocks of `GET /perps/funding` and nothing else. Pure
 * and typed, so a component only draws what is here. A figure with no input is `null`, never 0; a share over a
 * zero whole is `null`. Funding is not a direction: nothing here carries an up or down meaning, only a sign
 * (positive: longs pay shorts).
 */

/** The seconds in an hour: funding is paid on the hour. */
const HOUR_S = 3600;

/* ------------------------------------------------------------------ */
/* The headline                                                        */
/* ------------------------------------------------------------------ */

/** What one side of the market (native or HIP-3) says, with the statistic that leads the headline. */
export interface HalfFigure {
  markets: number;
  /** The weighted statistic the headline leads with (median or average), for this side. */
  value: number | null;
  /** The statistic that does not lead, for this side. */
  other: number | null;
}

export interface HeadlineFigures {
  /** `med` when removing one market flips the average's sign or moves it by more than half: the median leads then. */
  headKind: "avg" | "med";
  head: number | null;
  /** The statistic that does not lead. */
  other: number | null;
  /** The market whose removal moves the average most, and the average without it. */
  influencer: { id: string; without: number } | null;
  /** The average minus the average without that market, in points of annual funding. */
  effectPts: number | null;
  native: HalfFigure | null;
  hip3: HalfFigure | null;
  markets: number;
  longsPay: number;
  shortsPay: number;
  atZero: number;
  skipped: number;
  /** The next full UTC hour and the seconds left until it at the moment of the read. */
  nextPaymentAt: number;
  secondsLeft: number | null;
}

const half = (group: GroupStats | null, kind: "avg" | "med"): HalfFigure | null =>
  group ? { markets: group.markets, value: group.stats[kind], other: group.stats[kind === "med" ? "avg" : "med"] } : null;

/**
 * The headline of the tab. The statistic that leads is the one the backend chose for the whole market
 * (`headKind`), and both sides are told with that same statistic so the three figures compare.
 */
export function headlineFigures(block: FundingHeadline, readAtMs: number | null): HeadlineFigures {
  const stats = block.all.stats;
  const kind = stats.headKind ?? "avg";
  return {
    headKind: kind,
    head: stats.head,
    other: kind === "med" ? stats.avg : stats.med,
    influencer: stats.influencer,
    effectPts: block.effectPts,
    native: half(block.native, kind),
    hip3: half(block.hip3, kind),
    markets: block.withRate,
    longsPay: block.longsPay,
    shortsPay: block.shortsPay,
    atZero: block.atZero,
    skipped: block.skipped,
    nextPaymentAt: block.nextPaymentAt,
    secondsLeft: readAtMs === null ? null : Math.min(HOUR_S, Math.max(0, Math.round((block.nextPaymentAt - readAtMs) / 1000))),
  };
}

/** "Median" or "Average": the word of the statistic that leads. */
export const headWord = (kind: "avg" | "med") => (kind === "med" ? "Median" : "Average");

/* ------------------------------------------------------------------ */
/* Dollars a day                                                       */
/* ------------------------------------------------------------------ */

/** Who pays in a market, from the sign of its rate. */
export type Payer = "longs" | "shorts";

export interface PaidFacts {
  id: string;
  /** The dollars a day that move in this market, always positive. */
  usd: number;
  payer: Payer;
}

export interface PaidFigures {
  longsPayUsd: number | null;
  shortsPayUsd: number | null;
  /** Both sides added; null when neither is known. */
  totalUsd: number | null;
  longsShare: number | null;
  shortsShare: number | null;
  largest: PaidFacts | null;
  /** The ten largest markets' part of the dollars that move a day. */
  topShare: number | null;
  markets: number;
}

const paidFacts = (row: { id: string; usd: number }): PaidFacts => ({ id: row.id, usd: Math.abs(row.usd), payer: row.usd >= 0 ? "longs" : "shorts" });

/** The dollars of the day, by side. */
export function paidFigures(block: FundingPaid): PaidFigures {
  const known = [block.longsPayUsd, block.shortsPayUsd].filter((value): value is number => value !== null);
  const totalUsd = known.length > 0 ? known.reduce((sum, value) => sum + value, 0) : null;
  return {
    longsPayUsd: block.longsPayUsd,
    shortsPayUsd: block.shortsPayUsd,
    totalUsd,
    longsShare: fractionOf(block.longsPayUsd, totalUsd),
    shortsShare: fractionOf(block.shortsPayUsd, totalUsd),
    largest: block.largest ? paidFacts(block.largest) : null,
    topShare: block.topShare,
    markets: block.markets,
  };
}

/** Every market of the dollars, the one that moves the most first (the order the backend gives). */
export const paidRows = (block: FundingPaid): PaidFacts[] => block.rows.map(paidFacts);

/* ------------------------------------------------------------------ */
/* By segment                                                          */
/* ------------------------------------------------------------------ */

export type SegmentKind = "dex" | "category";


export interface SegmentFacts {
  key: string;
  label: string;
  markets: number;
  oiUsd: number | null;
  /** Weighted median annual funding, in percent; null with no market that has both a rate and an open interest. */
  median: number | null;
  /** The markets where longs pay, over the markets with a rate. */
  longsShare: number | null;
}

const segmentLabel = (kind: SegmentKind, key: string) => (kind === "category" ? categoryLabel(key) : key === "native" ? "Native" : key);

const segmentFacts = (kind: SegmentKind, row: FundingCutRow): SegmentFacts => ({
  key: row.key,
  label: segmentLabel(kind, row.key),
  markets: row.markets,
  oiUsd: row.oiUsd,
  median: row.stats.med,
  longsShare: fractionOf(row.longsPay, row.longsPay + row.shortsPay),
});

/** The rows of one cut, the largest open interest first; `null` when the cut was not read (no categories copy). */
export function segmentRows(cuts: FundingCuts, kind: SegmentKind): SegmentFacts[] | null {
  const rows = kind === "dex" ? cuts.byDex : cuts.byCategory;
  return rows ? rows.map((row) => segmentFacts(kind, row)) : null;
}

export interface SegmentExtremes {
  highest: SegmentFacts;
  lowest: SegmentFacts;
}

/**
 * The segments with the highest and the lowest median among those at or above the open interest floor: a
 * segment of one small market would otherwise always be the extreme. `null` without a floor or with fewer
 * than two such segments.
 */
export function segmentExtremes(rows: readonly SegmentFacts[], floorUsd: number | null): SegmentExtremes | null {
  if (floorUsd === null) return null;
  const eligible = rows.filter((row) => row.median !== null && row.oiUsd !== null && row.oiUsd >= floorUsd);
  if (eligible.length < 2) return null;
  const byMedian = [...eligible].sort((a, b) => (b.median ?? 0) - (a.median ?? 0));
  return { highest: byMedian[0], lowest: byMedian[byMedian.length - 1] };
}

/* ------------------------------------------------------------------ */
/* The same asset on several DEXs                                      */
/* ------------------------------------------------------------------ */

export type PairScope = "floor" | "all";

export const PAIR_SCOPES: ReadonlyArray<{ value: PairScope; label: string }> = [
  { value: "floor", label: "Both $1M+" },
  { value: "all", label: "All" },
];

/** The pairs to show: those with both sides at the floor, or every pair. The backend's order is kept (above the floor first, the largest gap first). */
export const pairRows = (rows: readonly FundingPair[], scope: PairScope): FundingPair[] => (scope === "floor" ? rows.filter((row) => row.aboveFloor) : [...rows]);

/** The pair whose thinner side holds the most open interest: the one a trader could actually use. Null when there is no pair above the floor. */
export function bestPair(rows: readonly FundingPair[]): FundingPair | null {
  return rows.filter((row) => row.aboveFloor).reduce<FundingPair | null>((best, row) => (best === null || row.thinOiUsd > best.thinOiUsd ? row : best), null);
}

/* ------------------------------------------------------------------ */
/* History: sign changes and averages                                  */
/* ------------------------------------------------------------------ */

export const FLIP_WINDOWS: ReadonlyArray<{ value: Exclude<FundingWindow, "30d">; label: string; words: string }> = [
  { value: "24h", label: "24h", words: "24 hours" },
  { value: "7d", label: "7d", words: "7 days" },
];

export const AVERAGE_WINDOWS: ReadonlyArray<{ value: FundingWindow; label: string; words: string }> = [
  ...FLIP_WINDOWS,
  { value: "30d", label: "30d", words: "30 days" },
];

export const windowWords = (window: FundingWindow) => AVERAGE_WINDOWS.find((candidate) => candidate.value === window)?.words ?? window;

/**
 * Which hourly rate a set of figures is made of: the one basis when every window agrees, `mixed` when they
 * differ, `null` when no figure exists.
 */
export function basisSummary(bases: ReadonlyArray<FundingBasis | null>): FundingBasis | null {
  const known = [...new Set(bases.filter((basis): basis is FundingBasis => basis !== null))];
  return known.length === 0 ? null : known.length === 1 ? known[0] : "mixed";
}

/** The words that say, in few, what the history figures are made of. */
export function basisWords(basis: FundingBasis | null): string | null {
  if (basis === "paid") return "Paid hourly rates";
  if (basis === "sampled") return "Hourly rates sampled at the end of the hour";
  if (basis === "mixed") return "Paid and sampled hourly rates";
  return null;
}

export interface FlipFigures {
  window: FundingWindow;
  /** Markets that reach the coverage floor in the window: the ones that could be told. */
  qualified: number;
  /** Markets that changed side, which can be more than `rows.length` (the list is cut). */
  count: number;
  basis: FundingBasis | null;
  /** The largest open interest first. */
  rows: FundingFlipRow[];
}

/** The sign changes of one window. */
export function flipFigures(block: FundingFlips, window: Exclude<FundingWindow, "30d">): FlipFigures {
  const { qualified, count, basis, rows } = block.windows[window];
  return { window, qualified, count, basis, rows };
}

export interface AverageFacts {
  id: string;
  cells: Record<FundingWindow, FundingAverageCell>;
}

export interface AverageFigures {
  /** Only the markets that have an average in some window, in the backend's order (largest open interest first). */
  rows: AverageFacts[];
  /** Every tradable market of the block. */
  markets: number;
  /** Markets that reach the coverage floor in the longest window that has any. */
  qualified: number;
  basis: FundingBasis | null;
}

const hasAverage = (row: { [W in FundingWindow]: FundingAverageCell }) => (["24h", "7d", "30d"] as const).some((window) => row[window].avgYr !== null);

/**
 * The averages worth drawing. A market with no figure in any window (the history has not reached it) has
 * only empty cells, so it is left out of the table and counted in `markets`; the block says `ok` all the same.
 */
export function averageFigures(block: FundingAverages): AverageFigures {
  const rows = block.rows.filter(hasAverage).map((row) => ({ id: row.id, cells: { "24h": row["24h"], "7d": row["7d"], "30d": row["30d"] } }));
  const { windows } = block;
  return {
    rows,
    markets: block.rows.length,
    qualified: Math.max(windows["24h"].qualified, windows["7d"].qualified, windows["30d"].qualified),
    basis: basisSummary([windows["24h"].basis, windows["7d"].basis, windows["30d"].basis]),
  };
}

/** What a tip says about one cell: "23 of 24 hours, paid". */
export function cellCoverage(cell: FundingAverageCell, windowHours: number): string {
  return `${cell.hours} of ${windowHours} hours${cell.basis ? `, ${cell.basis}` : ""}`;
}

/* ------------------------------------------------------------------ */
/* The answer as a whole                                               */
/* ------------------------------------------------------------------ */

/** The oldest read time of the answer's blocks: a page is as old as its oldest figure. Null before any answer. */
export function oldestRead(answer: PerpsFunding): number | null {
  const blocks = [answer.headline, answer.lists, answer.paid, answer.pairs, answer.cuts, answer.flips, answer.averages];
  const reads = blocks.map((block) => block.readAt).filter((readAt): readAt is number => readAt !== null);
  return reads.length > 0 ? Math.min(...reads) : null;
}

/** The newest read of the page's blocks, for the top bar's "updated": each panel shows its own read time and says when it is stale. */
export function newestRead(answer: PerpsFunding): number | null {
  const blocks = [answer.headline, answer.lists, answer.paid, answer.pairs, answer.cuts, answer.flips, answer.averages];
  const reads = blocks.map((block) => block.readAt).filter((readAt): readAt is number => readAt !== null);
  return reads.length > 0 ? Math.max(...reads) : null;
}

/** True when a history block says the hourly table is not ready (still being built, or not computed yet): the panel waits instead of failing. */
export function historyIsWarming(reasons: readonly string[]): boolean {
  return reasons.includes("FUNDING_HISTORY_WARMING") || reasons.includes("FUNDING_HISTORY_NO_COPY") || reasons.includes("FUNDING_HEAT_NO_COPY");
}
