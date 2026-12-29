import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type {
  OiAtCap,
  OiByCategory,
  OiByDex,
  OiCapPressure,
  OiCapRow,
  OiCategoryRow,
  OiConcentration,
  OiCumulative,
  OiDexRow,
  OiGroup,
  OiHistoryHours,
  OiMarketRow,
  OiMoverRow,
  OiMovers,
  OiRibbon,
  OiScope,
  OiSeries,
  OiSplitRow,
  OiWindow,
  PerpsOi,
} from "@/services/perps";
import { fractionOf } from "../shared/figures";
import { categoryLabel } from "../shared/labels";

/**
 * Every figure of the Open interest tab, worked out from the blocks of `GET /perps/oi` and `GET /perps/oi/history`
 * and nothing else. Pure and typed, so a component only draws what is here. A figure with no input is `null`,
 * never 0; a share over a zero whole is `null`. Open interest has no direction: only the change of a figure is
 * signed.
 *
 * Two kinds of figure never mix. The LIVE figures (totals, shares, the cuts, the concentration, the caps, the
 * table's open interest) cover every tradable market. The HISTORY figures (every change, the movers, every series)
 * exist only for the markets the hourly table has history for, and each says over how many.
 */

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

export const SCOPES: ReadonlyArray<{ value: OiScope; label: string }> = [
  { value: "all", label: "All" },
  { value: "native", label: "Native" },
  { value: "hip3", label: "HIP-3" },
];

export const scopeWords = (scope: OiScope) => (scope === "all" ? "all markets" : scope === "native" ? "native markets" : "HIP-3 markets");

/** The windows of the group and market histories: the switch's label and the words a sentence says. */
export const HISTORY_WINDOWS: ReadonlyArray<{ value: OiHistoryHours; label: string; words: string }> = [
  { value: 24, label: "24h", words: "24 hours" },
  { value: 168, label: "7d", words: "7 days" },
  { value: 720, label: "30d", words: "30 days" },
  { value: 2160, label: "90d", words: "90 days" },
  { value: 8760, label: "1y", words: "1 year" },
];

/** The window a history opens on: the one every market with a history has. */
export const DEFAULT_HOURS: OiHistoryHours = 168;

export const windowWords = (hours: OiHistoryHours) => HISTORY_WINDOWS.find((window) => window.value === hours)?.words ?? `${hours} hours`;

/** A band of a scale as the tables write it: `$1B or more`, `$100M to $1B`, `Under $1M` (`upper` is the floor of the band above). */
export function bandLabel(floor: number, upper: number | null, format: (value: number) => string): string {
  if (upper === null) return `${format(floor)} or more`;
  if (floor === 0) return `Under ${format(upper)}`;
  return `${format(floor)} to ${format(upper)}`;
}

/* ------------------------------------------------------------------ */
/* The ribbon                                                          */
/* ------------------------------------------------------------------ */

/** What one perimeter says in the ribbon. */
export interface GroupFigure {
  markets: number | null;
  /** Of them, those that have an open interest figure. */
  withOi: number | null;
  oiUsd: number | null;
  share: number | null;
  volumeUsd: number | null;
  volumeOverOi: number | null;
}

const groupFigure = (group: OiGroup | null): GroupFigure | null => (group ? { markets: group.markets, withOi: group.withOi, oiUsd: group.oiUsd, share: group.share, volumeUsd: group.volumeUsd, volumeOverOi: group.volumeOverOi } : null);

/** The change of the whole market's open interest, and over how many markets it is computed: a change over 40 markets is not the market's change. */
export interface ChangeFigure {
  day: number | null;
  week: number | null;
  /** Markets the 24 h change is made of. */
  markets: number;
  /** Markets with an open interest figure now: what `markets` is a part of. */
  of: number | null;
}

export interface RibbonFigures {
  all: GroupFigure;
  native: GroupFigure | null;
  hip3: GroupFigure | null;
  /** Null until the hourly table has a sample a day back: the change cell is left out. */
  change: ChangeFigure | null;
  /** Markets left out of every sum because their open interest is missing. */
  skipped: number;
}

export function ribbonFigures(block: OiRibbon): RibbonFigures {
  const { all } = block;
  return {
    all: groupFigure(all) as GroupFigure,
    native: groupFigure(block.native),
    hip3: groupFigure(block.hip3),
    change: all.change24h.value === null ? null : { day: all.change24h.value, week: all.change7d.value, markets: all.change24h.markets, of: all.withOi },
    skipped: block.skipped,
  };
}

export interface ConcentrationFigures {
  largest: { id: string; oiUsd: number; share: number | null } | null;
  next: { id: string; oiUsd: number; share: number | null } | null;
  /** The ten largest markets together, and how many of them are native. */
  ten: OiCumulative | null;
  halfOfTotal: number | null;
  median: number | null;
  /** Markets with an open interest figure: what every figure of the block is made of. */
  markets: number;
  totalUsd: number;
  cumulative: OiCumulative[];
  /** The size classes with their band written out, the largest first. */
  classes: Array<{ key: string; label: string; markets: number; oiUsd: number; share: number | null }>;
}

export function concentrationFigures(block: OiConcentration): ConcentrationFigures {
  const ordered = [...block.sizeClasses].sort((a, b) => b.minUsd - a.minUsd);
  return {
    largest: block.largest,
    next: block.next,
    ten: block.cumulative.find((step) => step.k === 10) ?? null,
    halfOfTotal: block.halfOfTotal,
    median: block.median,
    markets: block.markets,
    totalUsd: block.totalUsd,
    cumulative: block.cumulative,
    classes: ordered.map((size, index) => ({ key: size.key, label: bandLabel(size.minUsd, index === 0 ? null : ordered[index - 1].minUsd, formatUsdAxis), markets: size.markets, oiUsd: size.oiUsd, share: size.share })),
  };
}

/** The markets at their cap, split by kind, and how many HIP-3 markets use half of their cap. */
export interface CapCounts {
  total: number;
  native: number;
  hip3: number;
  /** False when a DEX's at-cap list was not read: `total` is then a lower bound. */
  complete: boolean;
  aboveHalf: number;
  withCap: number;
}

export function capCounts(block: OiAtCap): CapCounts {
  const at = block.rows.filter((row) => row.atCap === true);
  return { total: block.count, native: at.filter((row) => row.dex === null).length, hip3: at.filter((row) => row.dex !== null).length, complete: block.complete, aboveHalf: block.aboveHalf, withCap: block.withCap };
}

/* ------------------------------------------------------------------ */
/* The history of a perimeter or a market                              */
/* ------------------------------------------------------------------ */

/** What the line draws. Open interest in dollars, or the 24 h volume over it (how many times the open interest trades in a day). */
export type HistoryMetric = "oi" | "turnover";

export const HISTORY_METRICS: ReadonlyArray<{ value: HistoryMetric; label: string }> = [
  { value: "oi", label: "Open interest" },
  { value: "turnover", label: "Volume / OI" },
];

/** A value and the hour it belongs to. */
export interface TimedValue {
  value: number;
  time: number;
}

/** How many markets a perimeter's series sums, against how many have open interest now. */
export interface MarketCoverage {
  /** Markets summed at the latest hour that has a figure, and the fewest and most over the window. */
  last: number;
  min: number;
  max: number;
  /** Markets with an open interest figure now (the ribbon's count for this perimeter); null when the ribbon was not read. */
  of: number | null;
  /** The latest point sums every market with open interest: only then is the line the perimeter's total. */
  complete: boolean;
}

/**
 * The count of markets behind a perimeter's series. The last point is the perimeter's total only when it sums
 * as many markets as the ribbon counts; a series that sums fewer (the table has history for some markets only)
 * says how many instead, and is never called a total.
 */
export function marketCoverage(markets: ReadonlyArray<number> | null, values: ReadonlyArray<number | null>, of: number | null): MarketCoverage | null {
  if (markets === null) return null;
  const present = markets.filter((_, index) => values[index] !== null);
  if (present.length === 0) return null;
  const last = markets[values.findLastIndex((value) => value !== null)];
  return { last, min: Math.min(...present), max: Math.max(...present), of, complete: of !== null && last === of };
}

/** The ribbon's count of markets with open interest for a perimeter. */
export function ribbonCount(ribbon: OiRibbon | null, scope: OiScope): number | null {
  const group = ribbon ? ribbon[scope] : null;
  return group ? group.withOi : null;
}

/** The ratio of 24 h volume to open interest of one hour; null when either is missing or the open interest is 0. */
export const turnoverOf = (volumeUsd: number | null, oiUsd: number | null) => (volumeUsd === null || oiUsd === null || oiUsd === 0 ? null : volumeUsd / oiUsd);

export interface HistoryFigures {
  metric: HistoryMetric;
  times: number[];
  /** One value per hour of the window for the chosen metric; null where the hour has none (a hole, never 0). */
  values: Array<number | null>;
  /** The open interest and the volume of each hour, as the tip says them. */
  oiUsd: Array<number | null>;
  volumeUsd: Array<number | null>;
  last: TimedValue | null;
  first: TimedValue | null;
  /** Last over first, minus 1: the change over the window. Null for the turnover (a ratio has no change worth a figure) or with one point. */
  change: number | null;
  /** Mean of the hours that have a value. */
  average: number | null;
  highest: TimedValue | null;
  lowest: TimedValue | null;
  /** Hours of the window and how many have a figure. */
  windowHours: number;
  present: number;
  missingHours: number;
  /** True when the hourly table starts after the window does (hours before its first row are not gaps). */
  startsLate: boolean;
  markets: ReadonlyArray<number> | null;
}

/** The figures of a series. A series with no figure in the window has every figure `null` and its line empty. */
export function historyFigures(series: OiSeries, metric: HistoryMetric): HistoryFigures {
  const values = series.times.map((_, index) => (metric === "oi" ? series.oiUsd[index] : turnoverOf(series.volumeUsd[index], series.oiUsd[index])));
  const timed: TimedValue[] = [];
  values.forEach((value, index) => {
    if (value !== null) timed.push({ value, time: series.times[index] });
  });
  const extreme = (better: (a: number, b: number) => boolean) => timed.reduce<TimedValue | null>((best, point) => (best === null || better(point.value, best.value) ? point : best), null);
  const first = timed[0] ?? null;
  const last = timed.at(-1) ?? null;
  return {
    metric,
    times: series.times,
    values,
    oiUsd: series.oiUsd,
    volumeUsd: series.volumeUsd,
    last,
    first,
    change: metric === "oi" && first && last && first.time !== last.time && first.value !== 0 ? last.value / first.value - 1 : null,
    average: timed.length === 0 ? null : timed.reduce((sum, point) => sum + point.value, 0) / timed.length,
    // The latest hour wins a tie, so "highest" names the most recent time the line stood there.
    highest: extreme((a, b) => a >= b),
    lowest: extreme((a, b) => a <= b),
    windowHours: series.coverage.hours,
    present: series.coverage.present,
    missingHours: series.coverage.missingHours,
    startsLate: series.coverage.firstHourMs !== null && series.coverage.firstHourMs > (series.times[0] ?? 0),
    markets: series.markets,
  };
}

const DAY_MS = 86_400_000;

/**
 * The marks of the time axis of a history, written as the axis prints them: every 6 hours for 24 hours, a UTC
 * midnight each day, every 5th, every 15th, then the first of every other month, so the labels never touch.
 */
export function historyMarks(times: readonly number[], hours: OiHistoryHours): Array<{ index: number; time: number; clock: boolean }> {
  if (hours === 24) return times.flatMap((time, index) => (new Date(time).getUTCHours() % 6 === 0 ? [{ index, time, clock: true }] : []));
  const midnights = times.flatMap((time, index) => (new Date(time).getUTCHours() === 0 ? [{ index, time, clock: false }] : []));
  if (hours === 8760) return midnights.filter((mark) => new Date(mark.time).getUTCDate() === 1).filter((_, position) => position % 2 === 0);
  const step = hours <= 168 ? 1 : hours <= 720 ? 5 : 15;
  return midnights.filter((_, position) => position % step === 0);
}

/** The days a window spans, for "over 7 days"; a 24 hour window says "24 hours". */
export const spanWords = (hours: OiHistoryHours) => windowWords(hours);

/** The codes a block carries while the hourly table has too few rows: a history that is not built yet, or a change with no sample to compare with. */
const WARMING_REASONS: readonly string[] = ["OI_HISTORY_WARMING", "OI_SAMPLES_WARMING"];

/** True when a block says the hourly table is not ready (nothing built yet): the panel waits instead of failing. */
export function historyIsWarming(reasons: readonly string[]): boolean {
  return reasons.some((reason) => WARMING_REASONS.includes(reason));
}

/* ------------------------------------------------------------------ */
/* The table of markets                                                */
/* ------------------------------------------------------------------ */

export type CapFilter = "any" | "at" | "half";

export const CAP_FILTERS: ReadonlyArray<{ value: CapFilter; label: string }> = [
  { value: "any", label: "Any cap" },
  { value: "at", label: "At cap" },
  { value: "half", label: "Half used or more" },
];

/** The share of its cap from which a HIP-3 market counts as "half used". */
export const HALF_CAP_PCT = 50;

/** The markets a cap filter keeps: those Hyperliquid lists at their cap, or those at or past half of theirs. */
export function filterByCap<T extends { atCap: boolean | null; capUsedPct: number | null }>(rows: readonly T[], filter: CapFilter): T[] {
  if (filter === "any") return [...rows];
  return rows.filter((row) => row.atCap === true || (filter === "half" && row.capUsedPct !== null && row.capUsedPct >= HALF_CAP_PCT));
}

/** True for a market the hourly table has history for: any of its three changes has a figure. The others are left empty, never 0. */
export const hasHistory = (row: OiMarketRow) => row.chg1h !== null || row.chg24h !== null || row.chg7d !== null;

/** How many of the table's markets have history. */
export const marketsWithHistory = (rows: readonly OiMarketRow[]) => rows.filter(hasHistory).length;

/** The `n` markets with the most open interest (the table's own order, kept for equal values by id). */
export const largestMarkets = (rows: readonly OiMarketRow[], n: number): OiMarketRow[] =>
  [...rows].sort((a, b) => (b.oiUsd ?? -1) - (a.oiUsd ?? -1) || a.id.localeCompare(b.id)).slice(0, n);

/* ------------------------------------------------------------------ */
/* By DEX and by category                                              */
/* ------------------------------------------------------------------ */

export interface DexFacts {
  dex: string;
  /** `Native` for the main DEX, else the DEX's name. */
  label: string;
  fullName: string | null;
  markets: number;
  oiUsd: number | null;
  share: number | null;
  volumeOverOi: number | null;
  native: boolean;
}

const dexFacts = (row: OiDexRow): DexFacts => ({
  dex: row.dex,
  label: row.dex === "native" ? "Native" : row.dex,
  fullName: row.fullName,
  markets: row.markets,
  oiUsd: row.oiUsd,
  share: row.share,
  volumeOverOi: row.volumeOverOi,
  native: row.dex === "native",
});

export interface DexFigures {
  rows: DexFacts[];
  /** The HIP-3 DEX with the most open interest and its part of the HIP-3 total. */
  largest: { dex: string; share: number } | null;
  active: number | null;
  /** Active and halted DEXs together. */
  dexes: number | null;
  halted: number | null;
  haltedMarkets: number | null;
}

export function dexFigures(block: OiByDex): DexFigures {
  const halted = block.haltedDexes === null ? null : block.haltedDexes.length;
  return {
    rows: block.rows.map(dexFacts),
    largest: block.largestHip3,
    active: block.activeDexes,
    dexes: block.activeDexes === null || halted === null ? null : block.activeDexes + halted,
    halted,
    haltedMarkets: block.haltedMarkets,
  };
}

export interface CategoryFacts {
  key: string;
  label: string;
  markets: number;
  oiUsd: number | null;
  nativeOiUsd: number | null;
  hip3OiUsd: number | null;
  share: number | null;
  volumeOverOi: number | null;
}

const categoryFacts = (row: OiCategoryRow): CategoryFacts => ({ key: row.key, label: categoryLabel(row.key), markets: row.markets, oiUsd: row.oiUsd, nativeOiUsd: row.nativeOiUsd, hip3OiUsd: row.hip3OiUsd, share: row.share, volumeOverOi: row.volumeOverOi });

export interface CategoryFigures {
  rows: CategoryFacts[];
  outside: { oiUsd: number | null; share: number | null; largest: { key: string; label: string; oiUsd: number } | null };
}

export function categoryFigures(block: OiByCategory): CategoryFigures {
  const { largest } = block.outsideCrypto;
  return {
    rows: block.rows.map(categoryFacts),
    outside: { oiUsd: block.outsideCrypto.oiUsd, share: block.outsideCrypto.share, largest: largest ? { key: largest.key, label: categoryLabel(largest.key), oiUsd: largest.oiUsd } : null },
  };
}

/* ------------------------------------------------------------------ */
/* Caps                                                                */
/* ------------------------------------------------------------------ */

/** How much of its cap a market uses, for its bar: a market at its cap draws the whole bar. */
export const capUsedForBar = (row: OiCapRow) => (row.atCap === true ? 100 : (row.capUsedPct ?? 0));

export interface CapFigures {
  counts: CapCounts;
  rows: OiCapRow[];
  /** The HIP-3 market that uses the largest part of its cap without being at it. */
  closest: OiCapRow | null;
}

export function capFigures(block: OiAtCap): CapFigures {
  const closest = block.rows.filter((row) => row.atCap !== true && row.capUsedPct !== null).reduce<OiCapRow | null>((best, row) => (best === null || (row.capUsedPct as number) > (best.capUsedPct as number) ? row : best), null);
  return { counts: capCounts(block), rows: block.rows, closest };
}

export interface PressureFacts {
  key: string;
  label: string;
  markets: number;
  oiUsd: number;
}

/** The classes of cap used, the highest first, each written as its band of percent. */
export function pressureRows(pressure: readonly OiCapPressure[]): PressureFacts[] {
  const ordered = [...pressure].sort((a, b) => b.minPct - a.minPct);
  const percent = (value: number) => `${value}%`;
  return ordered.map((band, index) => ({ key: band.key, label: bandLabel(band.minPct, index === 0 ? null : ordered[index - 1].minPct, percent), markets: band.markets, oiUsd: band.oiUsd }));
}

/** The HIP-3 markets that use less than 5 % of their cap (the last class), over the markets with a cap. */
export const underFivePercent = (rows: readonly PressureFacts[], withCap: number) => {
  const last = rows.at(-1);
  return last ? { markets: last.markets, share: fractionOf(last.markets, withCap) } : null;
};

/* ------------------------------------------------------------------ */
/* Movers                                                              */
/* ------------------------------------------------------------------ */

export interface MoverFigures {
  /** Markets compared: the ones with open interest at both ends above the floor. */
  eligible: number;
  floorUsd: number;
  up: OiMoverRow[];
  down: OiMoverRow[];
}

export const moverFigures = (block: OiMovers): MoverFigures => ({ eligible: block.eligible, floorUsd: block.floorUsd, up: block.up, down: block.down });

/* ------------------------------------------------------------------ */
/* Positions or price                                                  */
/* ------------------------------------------------------------------ */

export const SPLIT_WINDOWS: ReadonlyArray<{ value: OiWindow; label: string; words: string }> = [
  { value: "1h", label: "1h", words: "1 hour" },
  { value: "24h", label: "24h", words: "24 hours" },
  { value: "7d", label: "7d", words: "7 days" },
];

/** The one scale of the split bars: the largest part of any row, either sign. */
export const splitScale = (rows: readonly OiSplitRow[]) => Math.max(1, ...rows.flatMap((row) => [Math.abs(row.positionsUsd), Math.abs(row.priceUsd)]));

/* ------------------------------------------------------------------ */
/* The answer as a whole                                               */
/* ------------------------------------------------------------------ */

/** The oldest read time of the answer's blocks: a page is as old as its oldest figure. Null before any answer. */
export function oldestRead(answer: PerpsOi): number | null {
  const blocks = [answer.ribbon, answer.byDex, answer.byCategory, answer.concentration, answer.movers, answer.atCap, answer.limits, answer.markets];
  const reads = blocks.map((block) => block.readAt).filter((readAt): readAt is number => readAt !== null);
  return reads.length > 0 ? Math.min(...reads) : null;
}

/** The newest read of the page's blocks, for the top bar's "updated": each panel shows its own read time and says when it is stale. */
export function newestRead(answer: PerpsOi): number | null {
  const blocks = [answer.ribbon, answer.byDex, answer.byCategory, answer.concentration, answer.movers, answer.atCap, answer.limits, answer.markets];
  const reads = blocks.map((block) => block.readAt).filter((readAt): readAt is number => readAt !== null);
  return reads.length > 0 ? Math.max(...reads) : null;
}

/** One DAY in ms, exported for the Report's sentence about the window. */
export const DAY = DAY_MS;
