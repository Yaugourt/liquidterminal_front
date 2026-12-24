import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type {
  FundingHistoryDays,
  FundingHourlySeries,
  MarketClosedData,
  MarketEvent,
  MarketLiquidationsWindow,
  MarketRowData,
  MarketTwapsData,
  OiHistoryHours,
  PositioningMarket,
  PriceHistoryHours,
  RunningOrder,
} from "@/services/perps";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { doorToTab } from "../shared/labels";
import { executedKind, type RunningRow } from "../order-flow/model";

/* ------------------------------------------------------------------ */
/* The address                                                         */
/* ------------------------------------------------------------------ */

/**
 * The address of a market's page. A HIP-3 id holds a colon (`xyz:SP500`), which is a legal character of a path
 * segment, so it stays readable; the encoded form (`xyz%3ASP500`) opens the same page.
 */
export const marketPath = (id: string): string => `/perpetuals/${encodeURIComponent(id).replace(/%3A/gi, ":")}`;

/** The market id an address segment says, decoded (Next hands over the segment as the browser wrote it). */
export function marketFromSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** The door to the Liquidity tab, opened on this market's own history (`?market=`). */
export const liquidityDoor = (id: string): DoorTarget => {
  const door = doorToTab("Liquidity");
  return { ...door, href: `${door.href}?market=${encodeURIComponent(id)}` };
};

/* ------------------------------------------------------------------ */
/* The windows of each panel                                           */
/* ------------------------------------------------------------------ */

interface WindowOption<V> {
  value: V;
  label: string;
  words: string;
}

export const PRICE_WINDOWS: ReadonlyArray<WindowOption<PriceHistoryHours>> = [
  { value: 24, label: "24h", words: "24 hours" },
  { value: 168, label: "7d", words: "7 days" },
  { value: 720, label: "30d", words: "30 days" },
];
export const DEFAULT_PRICE_HOURS: PriceHistoryHours = 168;

export const FUNDING_WINDOWS: ReadonlyArray<WindowOption<FundingHistoryDays>> = [
  { value: 7, label: "7d", words: "7 days" },
  { value: 30, label: "30d", words: "30 days" },
  { value: 90, label: "90d", words: "90 days" },
];
export const DEFAULT_FUNDING_DAYS: FundingHistoryDays = 30;

export const OI_WINDOWS: ReadonlyArray<WindowOption<OiHistoryHours>> = [
  { value: 24, label: "24h", words: "24 hours" },
  { value: 168, label: "7d", words: "7 days" },
  { value: 720, label: "30d", words: "30 days" },
  { value: 2160, label: "90d", words: "90 days" },
];
export const DEFAULT_OI_HOURS: OiHistoryHours = 168;

export const LIQUIDATION_WINDOWS: ReadonlyArray<WindowOption<MarketLiquidationsWindow>> = [
  { value: "24h", label: "24h", words: "24 hours" },
  { value: "7d", label: "7d", words: "7 days" },
  { value: "30d", label: "30d", words: "30 days" },
];

export const wordsOf = <V>(options: ReadonlyArray<WindowOption<V>>, value: V): string => options.find((option) => option.value === value)?.words ?? "";

/* ------------------------------------------------------------------ */
/* The ribbon                                                          */
/* ------------------------------------------------------------------ */

/** Funding is paid every hour, so a year holds this many payments (the backend's `fundingYr` is the hourly rate times this, in percent). */
export const HOURS_PER_YEAR = 8760;

export interface RibbonFacts {
  price: number | null;
  prevDayPx: number | null;
  midPx: number | null;
  /** Mark over the price 24 hours ago, minus 1. */
  change24h: number | null;
  volumeUsd: number | null;
  /** The rank among the markets of the market's own DEX that have the figure. */
  volumeRank: { rank: number; of: number } | null;
  /** The DEX the ranks are counted in: `native` or the HIP-3 DEX. */
  rankScope: string;
  volumeOverOi: number | null;
  baseUnits: number | null;
  oiUsd: number | null;
  oiRank: { rank: number; of: number } | null;
  oiShareOfDex: number | null;
  /** The open interest cap of a HIP-3 market: the cap, the share of it used and whether Hyperliquid lists the market as at it. */
  cap: { capUsd: number; usedPct: number | null; atCap: boolean | null } | null;
  /** Percent a year, positive when longs pay shorts. */
  fundingYr: number | null;
  fundingHourly: number | null;
  payer: "longs" | "shorts" | null;
  oraclePx: number | null;
  /** Mark over oracle, minus 1, in basis points. */
  markVsOracleBp: number | null;
  /** The premium Hyperliquid reports, in basis points. */
  premiumBp: number | null;
  /** The gap between the two impact prices over the mid, in basis points. */
  impactGapBp: number | null;
  maxLeverage: number | null;
  /** `true`: isolated margin only; `false`: cross or isolated; null: not known. */
  onlyIsolated: boolean | null;
  category: string | null;
  dex: string | null;
}

const rankOf = (rank: number | null, of: number): { rank: number; of: number } | null => (rank === null ? null : { rank, of });

export function ribbonFacts({ row, rank, volumeOverOi }: MarketRowData): RibbonFacts {
  const mid = row.midPx;
  return {
    price: row.markPx,
    prevDayPx: row.prevDayPx,
    midPx: mid,
    change24h: row.chg24h,
    volumeUsd: row.volume24hUsd,
    volumeRank: rankOf(rank.volumeRank, rank.volumeRanked),
    rankScope: rank.dex,
    volumeOverOi,
    baseUnits: row.dayBaseVlm,
    oiUsd: row.oiUsd,
    oiRank: rankOf(rank.oiRank, rank.oiRanked),
    oiShareOfDex: rank.oiShareOfDex,
    cap: row.capUsd === null ? null : { capUsd: row.capUsd, usedPct: row.capUsedPct, atCap: row.atCap },
    fundingYr: row.fundingYr,
    fundingHourly: row.fundingRate,
    payer: row.fundingRate === null || row.fundingRate === 0 ? null : row.fundingRate > 0 ? "longs" : "shorts",
    oraclePx: row.oraclePx,
    markVsOracleBp: row.markPx !== null && row.oraclePx !== null && row.oraclePx !== 0 ? (row.markPx / row.oraclePx - 1) * 1e4 : null,
    premiumBp: row.premium === null ? null : row.premium * 1e4,
    impactGapBp: row.impactPxs !== null && mid !== null && mid !== 0 ? ((row.impactPxs[1] - row.impactPxs[0]) / mid) * 1e4 : null,
    maxLeverage: row.maxLeverage,
    onlyIsolated: row.onlyIsolated,
    category: row.category,
    dex: row.dex,
  };
}

/* ------------------------------------------------------------------ */
/* An hourly line                                                      */
/* ------------------------------------------------------------------ */

export interface TimedValue {
  value: number;
  time: number;
}

/** What an hourly series says over its window: the end points, the extremes and the mean of the hours that have a figure. */
export interface SeriesFigures {
  values: ReadonlyArray<number | null>;
  times: readonly number[];
  first: TimedValue | null;
  last: TimedValue | null;
  highest: TimedValue | null;
  lowest: TimedValue | null;
  mean: number | null;
  present: number;
  windowHours: number;
}

/** The figures of a series; the latest hour wins a tie for the highest or the lowest. A hole is skipped, never read as 0. */
export function seriesFigures(times: readonly number[], values: ReadonlyArray<number | null>): SeriesFigures {
  const timed: TimedValue[] = [];
  values.forEach((value, index) => {
    if (value !== null) timed.push({ value, time: times[index] });
  });
  const extreme = (better: (a: number, b: number) => boolean) => timed.reduce<TimedValue | null>((best, point) => (best === null || better(point.value, best.value) ? point : best), null);
  return {
    values,
    times,
    first: timed[0] ?? null,
    last: timed.at(-1) ?? null,
    highest: extreme((a, b) => a >= b),
    lowest: extreme((a, b) => a <= b),
    mean: timed.length === 0 ? null : timed.reduce((sum, point) => sum + point.value, 0) / timed.length,
    present: timed.length,
    windowHours: values.length,
  };
}

/** The change from the first hour that has a figure to the last, as a fraction; null with fewer than two hours or a first figure of 0. */
export function changeOver(figures: SeriesFigures): number | null {
  const { first, last } = figures;
  return first === null || last === null || first.time === last.time || first.value === 0 ? null : last.value / first.value - 1;
}

/** A chart shows from this many hours with a figure; below it the panel is one line that says it is being recorded. */
export const MIN_HOURS_TO_DRAW = 6;

/** The marks of the time axis: every 6 hours for 24 hours, then a UTC midnight each day, every 5th day for a month and more. */
export function axisMarksOf(times: readonly number[], hours: number): Array<{ index: number; time: number; clock: boolean }> {
  if (hours <= 24) return times.flatMap((time, index) => (new Date(time).getUTCHours() % 6 === 0 ? [{ index, time, clock: true }] : []));
  const midnights = times.flatMap((time, index) => (new Date(time).getUTCHours() === 0 ? [{ index, time, clock: false }] : []));
  const step = hours <= 168 ? 1 : hours <= 720 ? 5 : 15;
  return midnights.filter((_, position) => position % step === 0);
}

/** The funding of each hour as a percent a year (positive: longs pay shorts); an hour with no rate stays null. */
export const fundingYearValues = (series: FundingHourlySeries): Array<number | null> => series.rates.map((rate) => (rate === null ? null : rate * HOURS_PER_YEAR * 100));

/** Hours of the funding series where longs paid, over the hours that have a rate. */
export function longsPaid(series: FundingHourlySeries): { hours: number; of: number } {
  const rated = series.rates.filter((rate): rate is number => rate !== null);
  return { hours: rated.filter((rate) => rate > 0).length, of: rated.length };
}

/* ------------------------------------------------------------------ */
/* Why a figure is missing                                             */
/* ------------------------------------------------------------------ */

/** What a machine reason of the answer says, for the tip of a dash and for the status lines. */
export function reasonWords(reason: string | undefined): string {
  switch (reason) {
    case "MARKET_CLOSED_OFF":
      return "The closed trades are not read: the paid read is switched off";
    case "MARKET_CLOSED_NO_COPY":
      return "The closed trades of this market have not been read yet";
    case "MARKET_EVENTS_NOT_STARTED":
    case "MARKET_EVENTS_NO_DATA":
      return "The journal of changes has not started";
    case "PRICE_HISTORY_WARMING":
      return "The hourly price table does not hold this market yet";
    case "POSITIONING_COIN_NOT_COVERED":
      return "The cohort of top traders covers native markets only";
    case "NATIVE_CONTEXTS_NO_COPY":
    case "HIP3_UNIVERSE_NO_COPY":
      return "The market snapshot has no copy yet";
    case "TWAP_NO_COPY":
      return "The TWAP view has no copy yet";
    case "LIQUIDITY_MARKETS_MISSING":
      return "The books of this market have not been read yet";
    case "LIQUIDITY_COST_NOT_TIER_A":
      return "The order cost is read for the largest markets only";
    case "LIQUIDITY_COST_NO_COPY":
    case "LIQUIDITY_COST_NOT_READ":
      return "The order cost of this market has not been read yet";
    case "LIQUIDITY_COST_EXTENDED_OFF":
      return "The order cost is not read: the paid read is switched off";
    default:
      return "No figure";
  }
}

/** The first reason of a block as words, for the tip of a dash. */
export const firstReason = (reasons: readonly string[]): string => reasonWords(reasons[0]);

/* ------------------------------------------------------------------ */
/* TWAPs                                                               */
/* ------------------------------------------------------------------ */

/** The running TWAP orders of the market as the table lists them (the largest by what is left first, at most 50). */
export function twapRows(orders: readonly RunningOrder[], nowMs: number): RunningRow[] {
  return orders.map((order) => ({
    id: order.twapId,
    market: order.market,
    isPerp: order.isPerp,
    side: order.side,
    orderedUsd: order.totalUsd,
    executedUsd: order.executedUsd,
    leftUsd: order.remainingUsd,
    pctDone: order.pctDone,
    lengthMs: Math.max(0, order.endsMs - order.startedMs),
    endsInMs: Math.max(0, order.endsMs - nowMs),
    startedMs: order.startedMs,
    endsMs: order.endsMs,
    user: order.user,
    sz: order.sz,
    midPx: order.midPx,
    kind: executedKind(order),
  }));
}

export interface TwapFacts {
  started: number;
  running: number;
  leftUsd: number;
  buyLeftUsd: number;
  sellLeftUsd: number;
  /** True while a running order's executed amount is an estimate: the figures that rest on it say so. */
  estimated: boolean;
  executedUsd: number;
  /** What the finished and stopped orders bought and sold, and the difference. */
  flow: MarketTwapsData["flow"];
  /** Orders the source held but the back did not list (the rows are cut at 50). */
  complete: boolean;
  /** The tally is cut at the source's row cap: the counts are of the rows read. */
  cut: boolean;
  fromMs: number;
  hours: number;
}

export function twapFacts(data: MarketTwapsData): TwapFacts {
  return {
    started: data.started,
    running: data.running,
    leftUsd: data.remaining.remainingUsd,
    buyLeftUsd: data.remaining.buyRemainingUsd,
    sellLeftUsd: data.remaining.sellRemainingUsd,
    estimated: data.remaining.exact < data.remaining.orders,
    executedUsd: data.executedUsd,
    flow: data.flow,
    complete: data.ordersComplete,
    cut: !data.coverage.complete,
    fromMs: data.coverage.fromMs,
    hours: data.coverage.hours,
  };
}

/* ------------------------------------------------------------------ */
/* Closed trades                                                       */
/* ------------------------------------------------------------------ */

export interface ClosedFacts {
  trades: number;
  pnlUsd: number;
  feesUsd: number;
  volumeUsd: number;
  long: { count: number; pnlUsd: number };
  short: { count: number; pnlUsd: number };
  longShare: number | null;
  avgPnlPct: number | null;
  /** Average time a round trip was held, in seconds; null when the provider gives none. */
  avgHoldS: number | null;
}

export function closedFacts({ summary }: MarketClosedData): ClosedFacts {
  return {
    trades: summary.totalTrades,
    pnlUsd: summary.totalPnlUsd,
    feesUsd: summary.totalFeesUsd,
    volumeUsd: summary.totalVolumeUsd,
    long: summary.long,
    short: summary.short,
    longShare: summary.longShare,
    avgPnlPct: summary.avgPnlPct,
    avgHoldS: summary.avgDurationS,
  };
}

/* ------------------------------------------------------------------ */
/* Top traders                                                         */
/* ------------------------------------------------------------------ */

export interface TraderFacts {
  longNotional: number;
  shortNotional: number;
  netNotional: number;
  grossNotional: number;
  longShare: number | null;
  longCount: number;
  shortCount: number;
  traderCount: number;
  rank: number | null;
  coins: number;
  cohortSize: number;
  shareOfOi: { long: number | null; short: number | null };
}

/** What the cohort holds on the coin, or null when it holds nothing (the answer is "nothing held", not a gap). */
export function traderFacts(now: PositioningMarket): TraderFacts | null {
  const row = now.row;
  if (row === null) return null;
  return {
    longNotional: row.longNotional,
    shortNotional: row.shortNotional,
    netNotional: row.netNotional,
    grossNotional: row.grossNotional,
    longShare: row.longShare,
    longCount: row.longCount,
    shortCount: row.shortCount,
    traderCount: row.traderCount,
    rank: now.rank,
    coins: now.coins,
    cohortSize: now.cohortSize,
    shareOfOi: { long: row.longShareOfOi, short: row.shortShareOfOi },
  };
}

/* ------------------------------------------------------------------ */
/* Changes                                                             */
/* ------------------------------------------------------------------ */

/** The label of each kind of change, and the sentence a row says. */
export function eventWords(event: MarketEvent): { label: string; text: string } {
  const usd = (value: string | null) => (value === null || Number.isNaN(Number(value)) ? "" : formatUsdFigure(Number(value)));
  switch (event.kind) {
    case "listed":
      return { label: "Listed", text: event.to === null ? "The market was listed" : `The market was listed with a maximum leverage of ${event.to}x` };
    case "delisted":
      return { label: "Delisted", text: "The market left the tradable list" };
    case "leverage":
      return { label: "Leverage", text: `Maximum leverage ${event.from ?? "?"}x to ${event.to ?? "?"}x` };
    case "isolated_only":
      return { label: "Margin", text: event.to === "true" ? "Now isolated margin only" : "No longer isolated margin only" };
    case "cap_hit":
      return { label: "Cap reached", text: `Open interest reached its cap${usd(event.to) ? ` at ${usd(event.to)}` : ""}` };
    case "cap_exit":
      return { label: "Cap left", text: `Open interest left its cap${usd(event.to) ? ` at ${usd(event.to)}` : ""}` };
  }
}
