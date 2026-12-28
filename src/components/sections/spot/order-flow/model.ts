import { formatUtcClock, formatUtcDay, formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct } from "@/lib/formatters/numberFormatting";
import type {
  SpotFlowErroredOrder,
  SpotFlowLargeClass,
  SpotFlowLatest,
  SpotFlowPair,
  SpotFlowPairRef,
  SpotFlowPairs,
  SpotFlowRunningOrder,
  SpotFlowSide,
  SpotFlowStatusGroup,
  SpotFlowStatuses,
  SpotFlowSummary,
  SpotFlowTrade,
} from "@/services/spot";
import { VOLUME_FLOOR_USD } from "../shared/figures";
import { pairText } from "../shared/labels";
import type { SortChoice } from "../shared/sort";

/**
 * Every figure of the Order flow tab of Spot, worked out from `GET /spot/order-flow` and nothing else. Pure and typed.
 *
 * Three rules, said once here:
 * - Buying and selling are two figures side by side. Nothing here takes one from the other.
 * - What is left of a running TWAP order is an ESTIMATE from the time elapsed (`leftShare`), recomputed at the page's
 *   instant. An order whose end has passed has nothing left: it leaves the list, and every total is added again from the
 *   orders kept, so a total and its rows never disagree.
 * - A figure with no input is `null`, never 0.
 */

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

export const SIDE_WORDS: Record<SpotFlowSide, string> = { B: "Buy", A: "Sell" };

/** The statuses of a TWAP order, in the order they are listed. */
export const STATUS_ORDER: readonly SpotFlowStatusGroup[] = ["running", "waiting", "finished", "stopped", "error", "other"];
export const STATUS_WORDS: Record<SpotFlowStatusGroup, string> = { running: "Running", waiting: "Awaiting trigger", finished: "Finished", stopped: "Stopped", error: "Ended in error", other: "Other" };

/** A ratio of the orders' dollars to a day's volume. It can pass 100% many times over; a small one never reads 0.0%. */
export function ofVolumeText(ratio: number): string {
  if (ratio === 0) return "0%";
  if (ratio < 0.0005) return "<0.1%";
  if (ratio < 10) return formatPct(ratio, { decimals: 1 });
  return `${formatCount(ratio * 100)}%`;
}

/** Why a figure against the volume is missing. */
export const OF_VOLUME_REASON = {
  no_price: { short: "not priced", long: "The pair has no price in dollars" },
  no_context: { short: "not read", long: "Hyperliquid's reading says nothing of this pair" },
  unpriced_quote: { short: "quote not priced", long: "The quote token has no price against USDC" },
  no_trade: { short: "no trade", long: "No trade on the pair in 24 hours" },
} as const;

/** A moment with its second, so two orders of the same size and wallet are still told apart: `6 Dec 23:16:36`. */
export const secondStamp = (at: number): string => `${formatUtcDay(at)} ${formatReadTime(at, "clock").replace(" UTC", "")}`;
/** A moment to the minute, without the zone (the column says UTC): `6 Dec 23:16`. */
export const minuteStamp = (at: number): string => `${formatUtcDay(at)} ${formatUtcClock(at)}`;

/** The window the statuses cover, in words: `24 h`, or less when the source was cut: `11 h`, `40 min`. */
export function windowWords(window: SpotFlowStatuses["window"]): string {
  if (window.complete) return "24 h";
  return window.hours >= 1 ? `${formatCount(window.hours)} h` : `${formatCount(window.hours * 60)} min`;
}

/* ------------------------------------------------------------------ */
/* What is left of the running orders                                  */
/* ------------------------------------------------------------------ */

/** The share of an order's size still to execute at `at`: the part of its length still to run, between 0 and 1. */
export const leftShare = (order: { startedAt: number; endsAt: number }, at: number): number => (order.endsAt <= order.startedAt ? 0 : Math.max(0, Math.min(1, (order.endsAt - at) / (order.endsAt - order.startedAt))));

/** A running order at the page's instant: `leftSz` and `leftUsd` are run down to it. */
export interface LiveOrder extends SpotFlowRunningOrder {
  /** What was left at the answer's own instant: the list is ordered by it, so rows do not move while they run down. */
  servedLeftUsd: number | null;
}

/** The orders still running at `at`, in the order given, with what is left of each. */
export function liveOrders(rows: readonly SpotFlowRunningOrder[], at: number): LiveOrder[] {
  return rows.flatMap((order) => {
    if (order.endsAt <= at) return [];
    const leftSz = order.sz * leftShare(order, at);
    return [{ ...order, leftSz, leftUsd: order.priceUsd === null ? null : leftSz * order.priceUsd, servedLeftUsd: order.leftUsd }];
  });
}

/** Buy and sell side by side, and the two added. */
export interface Sides {
  buy: number;
  sell: number;
  total: number;
}

export interface FlowTotals {
  orders: number;
  buys: number;
  sells: number;
  wallets: number;
  pairs: number;
  /** Orders with no price: counted, in no dollar figure. */
  unpriced: number;
  ordered: Sides;
  left: Sides;
  /** When the oldest of the orders started; null with no order (or from the served summary). */
  oldestStart: number | null;
  ofVolume: { ratio: number | null; reason: "no_order" | "no_volume" | "unread" | null; volume24h: number; pairsLeftOut: number };
}

const sides = <T extends { side: SpotFlowSide }>(rows: readonly T[], value: (row: T) => number | null): Sides => {
  let buy = 0;
  let sell = 0;
  for (const row of rows) {
    if (row.side === "B") buy += value(row) ?? 0;
    else sell += value(row) ?? 0;
  }
  return { buy, sell, total: buy + sell };
};

/** The 24 hour volume of each pair with an order, by coin; null when the pairs are not read. */
export function volumesOf(pairs: SpotFlowPairs | null): ReadonlyMap<string, number | null> | null {
  return pairs ? new Map(pairs.rows.map((row) => [row.pair.coin, row.volume24h])) : null;
}

/** The totals of the orders kept. */
export function totalsOf(rows: readonly LiveOrder[], volumes: ReadonlyMap<string, number | null> | null): FlowTotals {
  const coins = new Set(rows.map((row) => row.pair.coin));
  let volume24h = 0;
  let against = 0;
  let pairsLeftOut = 0;
  for (const coin of coins) {
    const volume = volumes?.get(coin) ?? null;
    const own = rows.filter((row) => row.pair.coin === coin);
    if (volume === null || own.some((row) => row.orderedUsd === null)) {
      pairsLeftOut += 1;
      continue;
    }
    volume24h += volume;
    against += own.reduce((sum, row) => sum + (row.orderedUsd ?? 0), 0);
  }
  return {
    orders: rows.length,
    buys: rows.filter((row) => row.side === "B").length,
    sells: rows.filter((row) => row.side === "A").length,
    wallets: new Set(rows.map((row) => row.wallet)).size,
    pairs: coins.size,
    unpriced: rows.filter((row) => row.priceUsd === null).length,
    ordered: sides(rows, (row) => row.orderedUsd),
    left: sides(rows, (row) => row.leftUsd),
    oldestStart: rows.length > 0 ? Math.min(...rows.map((row) => row.startedAt)) : null,
    ofVolume: {
      ratio: rows.length > 0 && volume24h > 0 ? against / volume24h : null,
      reason: rows.length === 0 ? "no_order" : volumes === null ? "unread" : volume24h > 0 ? null : "no_volume",
      volume24h,
      pairsLeftOut,
    },
  };
}

/** The totals as the answer serves them, used only while the list of orders itself is not read. */
export function servedTotals(summary: SpotFlowSummary): FlowTotals {
  return {
    orders: summary.orders,
    buys: summary.buys,
    sells: summary.sells,
    wallets: summary.wallets,
    pairs: summary.pairs,
    unpriced: summary.unpricedOrders,
    ordered: summary.orderedUsd,
    left: summary.leftUsd,
    oldestStart: null,
    ofVolume: { ratio: summary.ofVolume.ratio, reason: summary.ofVolume.reason, volume24h: summary.ofVolume.volume24h, pairsLeftOut: summary.ofVolume.pairsLeftOut },
  };
}

/* ------------------------------------------------------------------ */
/* By pair                                                             */
/* ------------------------------------------------------------------ */

/** A pair with a running order, its figures added from the orders kept. */
export type PairLine = SpotFlowPair;

/** The pair of an order as a row of the pairs, when the pairs themselves are not read: no volume is known. */
function bare(order: LiveOrder): SpotFlowPair {
  return {
    pair: order.pair,
    buys: 0,
    sells: 0,
    priceUsd: order.priceUsd,
    priceReason: order.priceReason,
    orderedBuyUsd: null,
    orderedSellUsd: null,
    leftBuyUsd: null,
    leftSellUsd: null,
    volume24h: null,
    volumeReason: "no_context",
    ofVolume: null,
    ofVolumeReason: "no_context",
  };
}

/**
 * The pairs with a running order, in the order the answer gives them (most left first at its instant, so rows do not move
 * while they run down). With the orders not read, the served rows as they are.
 */
export function pairLines(rows: readonly LiveOrder[] | null, served: SpotFlowPairs | null): PairLine[] {
  if (rows === null) return served?.rows ?? [];
  const groups = new Map<string, LiveOrder[]>();
  for (const row of rows) {
    const group = groups.get(row.pair.coin);
    if (group) group.push(row);
    else groups.set(row.pair.coin, [row]);
  }
  const known = new Map(served?.rows.map((row) => [row.pair.coin, row]) ?? []);
  const order = [...known.keys(), ...[...groups.keys()].filter((coin) => !known.has(coin))];
  return order.flatMap((coin) => {
    const own = groups.get(coin);
    if (!own) return [];
    const info = known.get(coin) ?? bare(own[0]);
    const priced = own.every((row) => row.priceUsd !== null);
    const ordered = sides(own, (row) => row.orderedUsd);
    const left = sides(own, (row) => row.leftUsd);
    const ofVolume = priced && info.volume24h !== null && info.volume24h > 0 ? ordered.total / info.volume24h : null;
    return [
      {
        ...info,
        buys: own.filter((row) => row.side === "B").length,
        sells: own.filter((row) => row.side === "A").length,
        orderedBuyUsd: priced ? ordered.buy : null,
        orderedSellUsd: priced ? ordered.sell : null,
        leftBuyUsd: priced ? left.buy : null,
        leftSellUsd: priced ? left.sell : null,
        ofVolume,
        ofVolumeReason: ofVolume !== null ? null : !priced ? "no_price" : (info.volumeReason ?? "no_trade"),
      },
    ];
  });
}

export const pairLeft = (line: PairLine): number | null => (line.leftBuyUsd === null || line.leftSellUsd === null ? null : line.leftBuyUsd + line.leftSellUsd);

/** The pair with the most left to execute and its part of all that is left; null with nothing priced. */
export function busiestPair(lines: readonly PairLine[]): { pair: SpotFlowPairRef; share: number } | null {
  const all = lines.reduce((sum, line) => sum + (pairLeft(line) ?? 0), 0);
  let best: PairLine | null = null;
  for (const line of lines) if ((pairLeft(line) ?? 0) > (best ? (pairLeft(best) ?? 0) : 0)) best = line;
  return best && all > 0 ? { pair: best.pair, share: (pairLeft(best) ?? 0) / all } : null;
}

/** Whether a pair traded enough in 24 hours for its orders against that volume to be put forward. */
export const enoughVolume = (line: PairLine): boolean => (line.volume24h ?? 0) >= VOLUME_FLOOR_USD;

/** The pair whose orders weigh the most against its volume of 24 hours, among those of `VOLUME_FLOOR_USD` or more; null when none has the figure. */
export function largestOfVolume(lines: readonly PairLine[]): { pair: SpotFlowPairRef; ofVolume: number } | null {
  let best: PairLine | null = null;
  for (const line of lines) if (enoughVolume(line) && line.ofVolume !== null && line.ofVolume > (best?.ofVolume ?? -1)) best = line;
  return best && best.ofVolume !== null ? { pair: best.pair, ofVolume: best.ofVolume } : null;
}

/* ------------------------------------------------------------------ */
/* The list of orders                                                  */
/* ------------------------------------------------------------------ */

export type OrderView = "running" | "errored";
export type SideFilter = "all" | SpotFlowSide;

export interface OrderFilters {
  q: string;
  /** A pair's coin, empty for every pair. */
  pair: string;
  side: SideFilter;
}

export const NO_ORDER_FILTERS: OrderFilters = { q: "", pair: "", side: "all" };

export function filterOrders<T extends { pair: SpotFlowPairRef; side: SpotFlowSide; wallet: string }>(rows: readonly T[], { q, pair, side }: OrderFilters): T[] {
  const needle = q.trim().toLowerCase();
  return rows.filter((row) => (side === "all" || row.side === side) && (pair === "" || row.pair.coin === pair) && (needle === "" || row.pair.name.toLowerCase().includes(needle) || row.wallet.toLowerCase().includes(needle)));
}

/** The pairs of a list, the one with the most orders first, for the drop-down. */
export function pairChoices(rows: ReadonlyArray<{ pair: SpotFlowPairRef }>): Array<{ coin: string; name: string; orders: number }> {
  const found = new Map<string, { coin: string; name: string; orders: number }>();
  for (const { pair } of rows) {
    const entry = found.get(pair.coin);
    if (entry) entry.orders += 1;
    else found.set(pair.coin, { coin: pair.coin, name: pairText(pair), orders: 1 });
  }
  return [...found.values()].sort((a, b) => b.orders - a.orders || a.name.localeCompare(b.name));
}

export type RunningSort = "left" | "ordered" | "ends" | "started";
export const RUNNING_SORTS: Readonly<Record<RunningSort, SortChoice<LiveOrder>>> = {
  left: { label: "Left", value: (row) => row.servedLeftUsd, dir: "desc", words: { desc: "Most first", asc: "Least first" } },
  ordered: { label: "Ordered", value: (row) => row.orderedUsd, dir: "desc", words: { desc: "Largest first", asc: "Smallest first" } },
  ends: { label: "End", value: (row) => row.endsAt, dir: "asc", words: { asc: "Soonest first", desc: "Latest first" } },
  started: { label: "Start", value: (row) => row.startedAt, dir: "desc", words: { desc: "Newest first", asc: "Oldest first" } },
};

export type ErroredSort = "started" | "executed" | "ordered";
export const ERRORED_SORTS: Readonly<Record<ErroredSort, SortChoice<SpotFlowErroredOrder>>> = {
  started: { label: "Start", value: (row) => row.startedAt, dir: "desc", words: { desc: "Newest first", asc: "Oldest first" } },
  executed: { label: "Executed", value: (row) => row.executedUsd, dir: "desc", words: { desc: "Most first", asc: "Least first" } },
  ordered: { label: "Ordered", value: (row) => row.orderedUsd, dir: "desc", words: { desc: "Largest first", asc: "Smallest first" } },
};

/* ------------------------------------------------------------------ */
/* The trades                                                          */
/* ------------------------------------------------------------------ */

/** `seen since` a moment when the listening does not reach the whole window: a count is then of less than 24 hours. */
export const coverageWords = (coverage: { complete: boolean; seenFrom: number }): string => (coverage.complete ? "in the last 24 h" : `seen since ${formatReadTime(coverage.seenFrom, "stamp")}`);

export const largeClass = (classes: readonly SpotFlowLargeClass[], floorUsd: number): SpotFlowLargeClass | null => classes.find((entry) => entry.floorUsd === floorUsd) ?? null;

/** One trade of the latest lists, with its pair. */
export interface LatestRow extends SpotFlowTrade {
  pair: SpotFlowPairRef;
}

/** The latest trades of every pair read, newest first. */
export function latestRows(latest: SpotFlowLatest): LatestRow[] {
  return latest.pairs.flatMap(({ pair, trades }) => trades.map((trade) => ({ ...trade, pair }))).sort((a, b) => b.time - a.time);
}

/** How long the latest trades of a pair cover, from the oldest to the newest; null under two trades. */
export const spanOf = (trades: ReadonlyArray<{ time: number }>): number | null => (trades.length < 2 ? null : Math.max(...trades.map((t) => t.time)) - Math.min(...trades.map((t) => t.time)));

/** A span in short: `19 s`, `12 min`, `3.5 h`. */
export function shortSpan(ms: number): string {
  if (ms < 60_000) return `${Math.max(1, Math.round(ms / 1000))} s`;
  if (ms < 5_400_000) return `${Math.round(ms / 60_000)} min`;
  return `${(ms / 3_600_000).toFixed(1)} h`;
}
