import type { BookFigures, DailyHistory, DepthBand, Deviation, OrderCost } from "@/services/stable";
import { dayMs, DAY_MS, HOUR_MS } from "./format";

/*
 * What the charts of the Stablecoins section compute from the answers of the service. Pure arithmetic, checked by
 * `scripts/charts/stable-*.check.mjs`.
 */

/* ------------------------------------------------------------------ How far from $1, and how often */

/** The width of a band, in basis points. */
export const BAND_BP = 2;
/** Closes further than this from $1 share the band at the end, so one odd hour does not flatten the others. */
export const FAR_BP = 30;

export interface GapBand {
  /** The band holds `fromBp <= gap < toBp`; null where it has no end. */
  fromBp: number | null;
  toBp: number | null;
  closes: number;
}
export interface GapBands {
  step: "hour" | "day";
  bands: readonly GapBand[];
  /** The closes that count: enough trades and dollars behind them (`countedFrom`). */
  counted: number;
  above: number;
  at: number;
  under: number;
  medianBp: number;
  /** Closes with a trade, but too little of it to count. */
  thin: number;
  /** Buckets of the window with no trade at all: no price, so in no band. */
  withoutTrade: number;
}

/** Every counted close of the window in bands of 2 bp, the empty ones in between kept. Null when no close counts. */
export function gapBands({ countedFrom, series, windows }: Deviation): GapBands | null {
  const window = windows[series.range];
  const traded = series.points.filter((point) => point[3] > 0);
  const gaps = traded.filter(([, , usd, trades]) => trades >= countedFrom.trades && usd >= countedFrom.usd).map(([, gap]) => gap);
  if (!window || gaps.length === 0) return null;
  const sorted = [...gaps].sort((a, b) => a - b);
  const slotOf = (gap: number) => Math.floor(Math.max(-FAR_BP - BAND_BP, Math.min(FAR_BP, gap)) / BAND_BP);
  // Zero is always on the axis: the distance to $1 is what the chart is about.
  const first = Math.min(-1, slotOf(sorted[0]));
  const last = Math.max(0, slotOf(sorted[sorted.length - 1]));
  const bands = Array.from({ length: last - first + 1 }, (_, i): GapBand => {
    const from = (first + i) * BAND_BP;
    return { fromBp: from < -FAR_BP ? null : from, toBp: from >= FAR_BP ? null : from + BAND_BP, closes: 0 };
  });
  for (const gap of gaps) bands[slotOf(gap) - first].closes++;
  const half = Math.floor(sorted.length / 2);
  return {
    step: series.step,
    bands,
    counted: gaps.length,
    above: gaps.filter((gap) => gap > 0).length,
    at: gaps.filter((gap) => gap === 0).length,
    under: gaps.filter((gap) => gap < 0).length,
    medianBp: sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2,
    thin: traded.length - gaps.length,
    withoutTrade: window.slots - traded.length,
  };
}

/* ------------------------------------------------------------------ Dollars traded by day */

export interface TradedDay {
  /** 00:00 UTC. */
  at: number;
  usd: number;
  trades: number;
  /** The window holds only a part of the day: its first or its last one. */
  partial: boolean;
}

/** The dollars of the window by UTC day. A day of the window without a trade is a true $0 (the contract says so). */
export function tradedDays({ series, windows }: Deviation): TradedDay[] {
  const window = windows[series.range];
  if (!window || window.slots === 0) return [];
  const end = window.from + window.slots * (series.step === "hour" ? HOUR_MS : DAY_MS);
  const first = Math.floor(window.from / DAY_MS);
  const days = Array.from({ length: Math.ceil(end / DAY_MS) - first }, (_, i): TradedDay => {
    const at = (first + i) * DAY_MS;
    return { at, usd: 0, trades: 0, partial: at < window.from || at + DAY_MS > end };
  });
  for (const [at, , usd, trades] of series.points) {
    const own = days[Math.floor(at / DAY_MS) - first];
    if (!own) continue;
    own.usd += usd;
    own.trades += trades;
  }
  return days;
}

/* ------------------------------------------------------------------ What an order costs, what the book holds */

export interface OrderCostRow {
  id: string;
  symbol: string;
  orderUsd: number;
  /** The cost in basis points; null when it cannot be said (see `sellWhy`, `buyWhy`): never a zero. */
  sell: number | null;
  buy: number | null;
  sellWhy: NoCost | null;
  buyWhy: NoCost | null;
}

/** Why an order has no cost: the levels read hold less than it, or the book has no mid to measure it from. */
export type NoCost = "notFilled" | "noMid";

/** One row per pair and size of order, in the order given. */
export function orderCosts(books: ReadonlyArray<Pick<BookFigures, "sell" | "buy"> & { symbol: string }>): OrderCostRow[] {
  const costAt = (side: readonly OrderCost[], orderUsd: number) => side.find((cost) => cost.orderUsd === orderUsd)?.bp ?? null;
  const whyAt = (side: readonly OrderCost[], orderUsd: number): NoCost | null => {
    const cost = side.find((one) => one.orderUsd === orderUsd);
    return !cost || cost.bp !== null ? null : cost.reason === "STABLE_BOOK_TOO_SHORT" ? "notFilled" : "noMid";
  };
  return books.flatMap((book) => {
    const sizes = [...new Set([...book.sell, ...book.buy].map((cost) => cost.orderUsd))].sort((a, b) => a - b);
    return sizes.map((orderUsd) => ({ id: `${book.symbol}:${orderUsd}`, symbol: book.symbol, orderUsd, sell: costAt(book.sell, orderUsd), buy: costAt(book.buy, orderUsd), sellWhy: whyAt(book.sell, orderUsd), buyWhy: whyAt(book.buy, orderUsd) }));
  });
}

export interface DepthRow {
  id: string;
  symbol: string;
  bid: DepthBand;
  ask: DepthBand;
  requiredUsd: number;
}

/** The dollars waiting within 0.2% of the middle, buyers and sellers, one row a pair. A `floor` is "at least". */
export const depthRows = (books: ReadonlyArray<Pick<BookFigures, "within20bp"> & { symbol: string }>): DepthRow[] =>
  books.map(({ symbol, within20bp }) => ({ id: symbol, symbol, bid: within20bp.bid, ask: within20bp.ask, requiredUsd: within20bp.requiredUsd }));

/* ------------------------------------------------------------------ From one day to the next */

export interface DayChange {
  /** 00:00 UTC of the later day. */
  at: number;
  /** Null when either of the two days has no reading: a change over several days is not the change of one. */
  change: number | null;
  /** The day in progress. */
  running: boolean;
}

/** The change of a daily series from each reading to the next, over the last `days` days. */
export function dayChanges(history: DailyHistory, days: number): DayChange[] {
  const start = dayMs(history.from);
  const today = Math.floor(history.lastAt / DAY_MS) * DAY_MS;
  const all = history.values.slice(1).map((value, i): DayChange => {
    const before = history.values[i];
    const at = start + (i + 1) * DAY_MS;
    return { at, change: value === null || before === null ? null : value - before, running: at === today };
  });
  return all.slice(-days);
}
