import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatShare, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type {
  LiquidationByMarket,
  LiquidationCascades,
  LiquidationChart,
  LiquidationClasses,
  LiquidationQuality,
  LiquidationSides,
  LiquidationTimelineBucket,
  LiquidationTop,
  LiquidationTotals,
  LiquidationsPeriod,
  LiquidationsScope,
  PerpsLiquidations,
} from "@/services/perps";
import { fractionOf } from "../shared/figures";

/**
 * Every figure of the Liquidations tab, worked out from the blocks of `GET /perps/liquidations` and nothing
 * else. Pure and typed, so a component only draws what is here. A figure with no input is `null`, never 0;
 * a share over a zero whole is `null`. The events with no side are always kept apart: they are in the totals
 * and in a line of their own, never in the longs or the shorts.
 */

/* ------------------------------------------------------------------ */
/* The window and the perimeter, as the address holds them             */
/* ------------------------------------------------------------------ */

export const PERIODS: ReadonlyArray<{ value: LiquidationsPeriod; label: string; words: string }> = [
  { value: "1h", label: "1h", words: "1 hour" },
  { value: "24h", label: "24h", words: "24 hours" },
  { value: "7d", label: "7d", words: "7 days" },
  { value: "30d", label: "30d", words: "30 days" },
];

export const SCOPES: ReadonlyArray<{ value: LiquidationsScope; label: string; words: string }> = [
  { value: "all", label: "All", words: "" },
  { value: "native", label: "Native", words: "native" },
  { value: "hip3", label: "HIP-3", words: "HIP-3" },
];

export const DEFAULT_PERIOD: LiquidationsPeriod = "24h";
export const DEFAULT_SCOPE: LiquidationsScope = "all";

const firstOf = (value: string | string[] | null | undefined) => (Array.isArray(value) ? value[0] : (value ?? undefined));

/** The period of an address (`?period=7d`); a missing or unknown value is the default. Usable in a server component. */
export function parsePeriod(value: string | string[] | null | undefined): LiquidationsPeriod {
  return PERIODS.find((period) => period.value === firstOf(value))?.value ?? DEFAULT_PERIOD;
}

/** The scope of an address (`?scope=hip3`); a missing or unknown value is the default. Usable in a server component. */
export function parseScope(value: string | string[] | null | undefined): LiquidationsScope {
  return SCOPES.find((scope) => scope.value === firstOf(value))?.value ?? DEFAULT_SCOPE;
}

/** "24 hours", "7 days": the window as a sentence writes it. */
export const periodWords = (period: LiquidationsPeriod) => PERIODS.find((candidate) => candidate.value === period)?.words ?? period;

/** The window and the perimeter as a panel's quiet word: "24 hours", "7 days, HIP-3". */
export function windowTitle(period: LiquidationsPeriod, scope: LiquidationsScope): string {
  const label = SCOPES.find((candidate) => candidate.value === scope)?.label ?? scope;
  return scope === "all" ? periodWords(period) : `${periodWords(period)}, ${label}`;
}

/** "on HIP-3 markets", "on native markets", or nothing for the whole venue. */
export function scopeClause(scope: LiquidationsScope): string {
  const words = SCOPES.find((candidate) => candidate.value === scope)?.words ?? "";
  return words === "" ? "" : `on ${words} markets`;
}

/** The length of a timeline bar as a quiet word: "30 minutes", "1 hour", "4 hours". */
export function stepWords(minutes: number): string {
  if (minutes < 60) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  const hours = minutes / 60;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

/* ------------------------------------------------------------------ */
/* The ribbon                                                          */
/* ------------------------------------------------------------------ */

/** What one side of the market (or the events with no side) liquidated, with its parts of the whole. */
export interface SideFigure {
  usd: number;
  count: number;
  usdShare: number | null;
  countShare: number | null;
}

export interface RibbonFigures {
  volumeUsd: number;
  events: number;
  /** `null` when the `sides` block was not read. */
  long: (SideFigure & { avgUsd: number | null }) | null;
  short: (SideFigure & { avgUsd: number | null }) | null;
  noSide: SideFigure | null;
  avgUsd: number | null;
  largestUsd: number | null;
  largestShare: number | null;
  /** The market and the time of the largest event, when the largest list holds it (to the cent). Else `null`. */
  largestEvent: { market: string; timeMs: number } | null;
  /** The market that liquidated most, with the rest of the window; `null` while the market table was not read. */
  topMarket: { market: string; usd: number; share: number | null; othersUsd: number } | null;
  /** Markets with an event. `null` unless the totals are `ok`: a `partial` totals block carries a stand-in 0. */
  markets: number | null;
}

const sidePart = (usd: number, count: number, totals: LiquidationTotals): SideFigure => ({ usd, count, usdShare: fractionOf(usd, totals.volumeUsd), countShare: fractionOf(count, totals.events) });

/** The money of two amounts agrees to the cent. */
const sameCents = (a: number, b: number) => Math.abs(a - b) < 0.005;

/** The ribbon's figures; `null` while the totals were not read. */
export function ribbonFigures(answer: PerpsLiquidations): RibbonFigures | null {
  const totals = answer.totals.data;
  if (!totals) return null;
  const sides: LiquidationSides | null = answer.sides.data;
  const markets = answer.byMarket.data ? marketRows(answer.byMarket.data) : null;
  const lead = markets?.[0];
  const largestRow = answer.top.data ? largestRows(answer.top.data)[0] : undefined;
  return {
    volumeUsd: totals.volumeUsd,
    events: totals.events,
    long: sides ? { ...sidePart(sides.long.volumeUsd, sides.long.count, totals), avgUsd: sides.long.avgSizeUsd } : null,
    short: sides ? { ...sidePart(sides.short.volumeUsd, sides.short.count, totals), avgUsd: sides.short.avgSizeUsd } : null,
    noSide: sides ? sidePart(sides.noSide.volumeUsd, sides.noSide.count, totals) : null,
    avgUsd: totals.avgSizeUsd,
    largestUsd: totals.largestUsd,
    largestShare: fractionOf(totals.largestUsd, totals.volumeUsd),
    largestEvent: largestRow && totals.largestUsd !== null && sameCents(largestRow.usd, totals.largestUsd) ? { market: largestRow.market, timeMs: largestRow.timeMs } : null,
    topMarket: lead ? { market: lead.market, usd: lead.usd, share: fractionOf(lead.usd, totals.volumeUsd), othersUsd: totals.volumeUsd - lead.usd } : null,
    markets: answer.totals.status === "ok" ? totals.markets : null,
  };
}

/* ------------------------------------------------------------------ */
/* What the table leaves out and how fresh it is                       */
/* ------------------------------------------------------------------ */

/** The feed is called late when the latest event is older than this at the end of the window. */
export const LATE_FEED_S = 15 * 60;

export interface QualityFacts {
  /** Time of the latest event, epoch ms. */
  lastEventAt: number | null;
  ingestLagS: number | null;
  /** The latest event is more than 15 minutes older than the end of the window. */
  late: boolean;
  /** Rows dated after the end of the window, left out of every figure. `null` when there were none. */
  futureRows: { count: number; usd: number } | null;
}

export function qualityFacts(quality: LiquidationQuality): QualityFacts {
  return {
    lastEventAt: quality.lastEventAt,
    ingestLagS: quality.ingestLagS,
    late: quality.ingestLagS !== null && quality.ingestLagS > LATE_FEED_S,
    futureRows: quality.futureRows.count > 0 ? { count: quality.futureRows.count, usd: quality.futureRows.volumeUsd } : null,
  };
}

/* ------------------------------------------------------------------ */
/* The timeline and its busiest periods                                */
/* ------------------------------------------------------------------ */

/** Bars in the list of the busiest periods. */
export const BUSIEST_PERIODS = 8;

export interface TimelineBar extends LiquidationTimelineBucket {
  /** What the bar draws: longs plus shorts (the events with no side are not drawn). */
  drawnUsd: number;
  /** The bar covers a whole period: it neither starts before the window nor is still running at its end. */
  complete: boolean;
}

export interface BusyBar extends TimelineBar {
  /** Its amount over the median period; `null` when that median is 0. */
  multiple: number | null;
}

export interface Timeline {
  stepMinutes: number;
  stepMs: number;
  bars: TimelineBar[];
  /** The complete bars, empty ones included: the population the median and the busiest periods are taken from. */
  complete: TimelineBar[];
  /** Median of the amount of the complete bars; `null` with none. */
  medianUsd: number | null;
  /** The largest complete bars, largest first, empty ones left out. */
  busiest: BusyBar[];
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * The bars of the timeline, with the periods worth ranking. The first bar is cut by the window's start and the
 * last one is still running, so neither is ranked nor enters the median: a half bar would read as a quiet period.
 */
export function timeline(chart: LiquidationChart): Timeline {
  const stepMs = chart.stepMinutes * 60_000;
  const bars: TimelineBar[] = chart.buckets.map((bucket) => ({
    ...bucket,
    drawnUsd: bucket.longUsd + bucket.shortUsd,
    complete: bucket.t >= chart.fromMs && bucket.t + stepMs <= chart.toMs,
  }));
  const complete = bars.filter((bar) => bar.complete);
  const medianUsd = median(complete.map((bar) => bar.drawnUsd));
  const busiest = complete
    .filter((bar) => bar.drawnUsd > 0)
    .sort((a, b) => b.drawnUsd - a.drawnUsd || a.t - b.t)
    .slice(0, BUSIEST_PERIODS)
    .map((bar) => ({ ...bar, multiple: medianUsd !== null && medianUsd > 0 ? bar.drawnUsd / medianUsd : null }));
  return { stepMinutes: chart.stepMinutes, stepMs, bars, complete, medianUsd, busiest };
}

/** The timeline holds no liquidation at all: its panel is empty, not a flat chart. */
export const timelineIsEmpty = (chart: LiquidationChart) => chart.buckets.every((bucket) => bucket.longUsd + bucket.shortUsd + bucket.noSideUsd === 0);

/** The mark of a bar on the time axis, for a window: every so often, as often as suits its length. `undefined`: the chart's own marks (24 hours). */
export function axisMarks(period: LiquidationsPeriod): ((startMs: number) => string | null) | undefined {
  switch (period) {
    case "1h":
      return (startMs) => (new Date(startMs).getUTCMinutes() % 15 === 0 ? formatUtcClock(startMs) : null);
    case "24h":
      return undefined;
    case "7d":
      return (startMs) => (new Date(startMs).getUTCHours() === 0 ? formatUtcDay(startMs) : null);
    case "30d":
      // A mark each Monday at midnight: about four on the axis.
      return (startMs) => {
        const d = new Date(startMs);
        return d.getUTCDay() === 1 && d.getUTCHours() === 0 ? formatUtcDay(startMs) : null;
      };
  }
}

/* ------------------------------------------------------------------ */
/* By market                                                           */
/* ------------------------------------------------------------------ */

export interface MarketFacts {
  market: string;
  /** The HIP-3 DEX; `null` for a native market. */
  dex: string | null;
  usd: number;
  events: number;
  longUsd: number;
  shortUsd: number;
  noSideUsd: number;
  longCount: number;
  shortCount: number;
  noSideCount: number;
  largestUsd: number;
  /** Part of the window's amount. */
  share: number | null;
  /** The longs' part of the market's amount (the events with no side count in the whole). */
  longShare: number | null;
  /** Liquidated amount over the market's open interest now; `null` without an open interest. */
  liqToOi: number | null;
}

/** Every market of the window, the largest amount first (the market's name breaks a tie). */
export function marketRows(block: LiquidationByMarket): MarketFacts[] {
  return block.rows
    .map((row) => ({
      market: row.market,
      dex: row.dex,
      usd: row.volumeUsd,
      events: row.events,
      longUsd: row.longUsd,
      shortUsd: row.shortUsd,
      noSideUsd: row.noSideUsd,
      longCount: row.longCount,
      shortCount: row.shortCount,
      noSideCount: row.noSideCount,
      largestUsd: row.largestUsd,
      share: row.share,
      longShare: fractionOf(row.longUsd, row.volumeUsd),
      liqToOi: row.liqToOi,
    }))
    .sort((a, b) => b.usd - a.usd || a.market.localeCompare(b.market));
}

export interface MarketTotals {
  markets: number;
  native: number;
  hip3: number;
  /** The amount of the HIP-3 markets and its part of the table's amount. */
  hip3Usd: number;
  hip3Share: number | null;
  lead: MarketFacts | null;
}

/** The figures over the whole table: how many markets, the HIP-3 part, the leader. */
export function marketTotals(rows: readonly MarketFacts[]): MarketTotals {
  const total = rows.reduce((sum, row) => sum + row.usd, 0);
  const hip3 = rows.filter((row) => row.dex !== null);
  const hip3Usd = hip3.reduce((sum, row) => sum + row.usd, 0);
  return { markets: rows.length, native: rows.length - hip3.length, hip3: hip3.length, hip3Usd, hip3Share: fractionOf(hip3Usd, total), lead: rows[0] ?? null };
}

/* ------------------------------------------------------------------ */
/* By size                                                             */
/* ------------------------------------------------------------------ */

export interface SizeFacts {
  /** "Under $10", "$10 to $100", "$1M or more": written from the bounds the answer gives. */
  label: string;
  fromUsd: number;
  toUsd: number | null;
  events: number;
  usd: number;
  largestUsd: number | null;
  eventShare: number | null;
  usdShare: number | null;
}

/** The class the bounds of the answer describe, in words. */
export function sizeLabel(fromUsd: number, toUsd: number | null): string {
  if (fromUsd === 0 && toUsd !== null) return `Under ${formatUsdAxis(toUsd)}`;
  if (toUsd === null) return `${formatUsdAxis(fromUsd)} or more`;
  return `${formatUsdAxis(fromUsd)} to ${formatUsdAxis(toUsd)}`;
}

export interface Sizes {
  rows: SizeFacts[];
  events: number;
  usd: number;
  /** The class with the most events and the one with the most dollars; `null` when nothing was liquidated. */
  mostEvents: SizeFacts | null;
  mostUsd: SizeFacts | null;
  /** The largest event of any class. */
  largestUsd: number | null;
}

/** The size classes over the whole window, smallest first. */
export function sizes(block: LiquidationClasses): Sizes {
  const rows = block.rows.map((row) => ({
    label: sizeLabel(row.fromUsd, row.toUsd),
    fromUsd: row.fromUsd,
    toUsd: row.toUsd,
    events: row.events,
    usd: row.volumeUsd,
    largestUsd: row.largestUsd,
    eventShare: row.shareOfEvents,
    usdShare: row.shareOfVolume,
  }));
  const events = rows.reduce((sum, row) => sum + row.events, 0);
  const usd = rows.reduce((sum, row) => sum + row.usd, 0);
  const pick = (by: (row: SizeFacts) => number) => (events === 0 ? null : rows.reduce<SizeFacts | null>((best, row) => (best === null || by(row) > by(best) ? row : best), null));
  const largest = rows.map((row) => row.largestUsd).filter((value): value is number => value !== null);
  return { rows, events, usd, mostEvents: pick((row) => row.events), mostUsd: pick((row) => row.usd), largestUsd: largest.length > 0 ? Math.max(...largest) : null };
}

/* ------------------------------------------------------------------ */
/* The largest liquidations                                            */
/* ------------------------------------------------------------------ */

export interface LargestFacts {
  timeMs: number;
  market: string;
  side: "Long" | "Short" | null;
  usd: number;
  fillPx: number | null;
  markPx: number | null;
  /** fill price over mark price, minus 1; `null` when either price is missing. */
  vsMark: number | null;
  /** "Market", "Backstop": the method as a word. */
  method: string | null;
  user: string;
}

const capitalised = (word: string) => (word === "" ? word : word[0].toUpperCase() + word.slice(1));

/** The largest events, the largest amount first (the later event breaks a tie). */
export function largestRows(block: LiquidationTop): LargestFacts[] {
  return block.rows
    .map((row) => ({
      timeMs: row.timeMs,
      market: row.market,
      side: row.side,
      usd: row.notionalUsd,
      fillPx: row.fillPx,
      markPx: row.markPx,
      vsMark: row.fillPx !== null && row.markPx !== null && row.markPx !== 0 ? row.fillPx / row.markPx - 1 : null,
      method: row.method === null || row.method === "" ? null : capitalised(row.method),
      user: row.user,
    }))
    .sort((a, b) => b.usd - a.usd || b.timeMs - a.timeMs);
}

export interface LargestTotals {
  rows: LargestFacts[];
  sumUsd: number;
  longs: number;
  shorts: number;
  noSide: number;
  /** The listed events' part of the window's amount; `null` without the totals. */
  shareOfWindow: number | null;
}

export function largestTotals(block: LiquidationTop, windowUsd: number | null): LargestTotals {
  const rows = largestRows(block);
  const sumUsd = rows.reduce((sum, row) => sum + row.usd, 0);
  return {
    rows,
    sumUsd,
    longs: rows.filter((row) => row.side === "Long").length,
    shorts: rows.filter((row) => row.side === "Short").length,
    noSide: rows.filter((row) => row.side === null).length,
    shareOfWindow: fractionOf(sumUsd, windowUsd),
  };
}

/* ------------------------------------------------------------------ */
/* The busiest minutes                                                 */
/* ------------------------------------------------------------------ */

export interface CascadeFacts {
  startMs: number;
  usd: number;
  count: number;
  longUsd: number;
  shortUsd: number;
  topMarket: string | null;
  topMarketUsd: number | null;
  /** The leading market's part of the minute. */
  topMarketShare: number | null;
}

export interface Cascades {
  floorUsd: number;
  rows: CascadeFacts[];
  /** Events and dollars of the listed minutes together. */
  events: number;
  usd: number;
}

/** The busiest calendar minutes, the largest amount first (the earlier minute breaks a tie). */
export function cascades(block: LiquidationCascades): Cascades {
  const rows = block.rows
    .map((row) => ({
      startMs: row.startMs,
      usd: row.volumeUsd,
      count: row.count,
      longUsd: row.longUsd,
      shortUsd: row.shortUsd,
      topMarket: row.topMarket?.market ?? null,
      topMarketUsd: row.topMarket?.volumeUsd ?? null,
      topMarketShare: fractionOf(row.topMarket?.volumeUsd ?? null, row.volumeUsd),
    }))
    .sort((a, b) => b.usd - a.usd || a.startMs - b.startMs);
  return { floorUsd: block.floorUsd, rows, events: rows.reduce((sum, row) => sum + row.count, 0), usd: rows.reduce((sum, row) => sum + row.usd, 0) };
}

/* ------------------------------------------------------------------ */
/* The page                                                            */
/* ------------------------------------------------------------------ */

/** The oldest read time of the answer's blocks: a page is as old as its oldest figure. Null when no block says. */
export function oldestRead(answer: PerpsLiquidations): number | null {
  const blocks = [answer.totals, answer.sides, answer.byMarket, answer.classes, answer.top, answer.cascades, answer.chart, answer.quality];
  const reads = blocks.map((block) => block.readAt).filter((readAt): readAt is number => readAt !== null);
  return reads.length > 0 ? Math.min(...reads) : null;
}

/** The newest read of the page's blocks, for the top bar's "updated": each panel shows its own read time and says when it is stale. */
export function newestRead(answer: PerpsLiquidations): number | null {
  const blocks = [answer.totals, answer.sides, answer.byMarket, answer.classes, answer.top, answer.cascades, answer.chart, answer.quality];
  const reads = blocks.map((block) => block.readAt).filter((readAt): readAt is number => readAt !== null);
  return reads.length > 0 ? Math.max(...reads) : null;
}

/** A part of a whole at one decimal; `<0.1%` for a part that exists but rounds to nothing, empty when it cannot be worked out. */
export function smallShare(part: number | null | undefined, whole: number | null | undefined = 1): string {
  if (part == null || whole == null || !Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) return "";
  const share = (part / whole) * 100;
  return part > 0 && share < 0.05 ? "<0.1%" : formatShare(part, whole, { decimals: 1 });
}
