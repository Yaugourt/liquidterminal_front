import type { SpotFlowPairRef, SpotFlowRunningOrder } from "@/services/spot";
import type { LiveOrder } from "./model";

/** The figures of the charts of the Order flow tab. Only types are imported, so the chart check runs it as it is. */

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
/** Under this many priced orders there is nothing to compare: the panel writes the figures. */
export const TWAP_MIN_ORDERS = 5;

/** The length of a bar, by how far the last order ends: hours, four hours, then days. All are blocks of the UTC day. */
export const runOffStep = (horizonMs: number): number => (horizonMs <= 2 * DAY_MS ? HOUR_MS : horizonMs <= 8 * DAY_MS ? 4 * HOUR_MS : DAY_MS);

export interface RunOffBlock {
  /** Start of the block, epoch ms. */
  t: number;
  /** What the orders that end in the block have left, in dollars. */
  buy: number;
  sell: number;
  buys: number;
  sells: number;
  /** The largest of them; null in an empty block. */
  largest: LiveOrder | null;
}

export interface RunOffFacts {
  stepMs: number;
  /** Every block from the one of `at` to the one the last order ends in, empty ones included. */
  blocks: RunOffBlock[];
  /** What all the priced orders have left. */
  buy: number;
  sell: number;
  /** Of it, what belongs to orders that end within 24 hours of `at`. */
  soonBuy: number;
  soonSell: number;
  orders: number;
  /** Orders with no price: in no bar. */
  unpriced: number;
  largest: LiveOrder | null;
}

/**
 * What the running orders still have to buy and to sell, by the time they end. Each order's whole remainder stands in the
 * block of its end, which assumes it keeps its even pace and runs to that end.
 */
export function runOff(rows: readonly LiveOrder[], at: number): RunOffFacts {
  const priced = rows.filter((row) => row.leftUsd !== null && row.endsAt > at);
  const stepMs = runOffStep(priced.reduce((most, row) => Math.max(most, row.endsAt - at), 0));
  const facts: RunOffFacts = { stepMs, blocks: [], buy: 0, sell: 0, soonBuy: 0, soonSell: 0, orders: priced.length, unpriced: rows.filter((row) => row.leftUsd === null).length, largest: null };
  if (priced.length === 0) return facts;
  const first = Math.floor(at / stepMs) * stepMs;
  // An order that ends exactly where a block starts belongs to the block before: it has nothing left in the new one.
  const blockOf = (endsAt: number) => Math.floor((endsAt - 1 - first) / stepMs);
  const count = Math.max(...priced.map((row) => blockOf(row.endsAt))) + 1;
  facts.blocks = Array.from({ length: count }, (_, index) => ({ t: first + index * stepMs, buy: 0, sell: 0, buys: 0, sells: 0, largest: null }));
  const more = (held: LiveOrder | null, row: LiveOrder) => (held === null || (row.leftUsd ?? 0) > (held.leftUsd ?? 0) ? row : held);
  for (const row of priced) {
    const block = facts.blocks[Math.max(0, blockOf(row.endsAt))];
    const left = row.leftUsd ?? 0;
    const soon = row.endsAt - at <= DAY_MS;
    if (row.side === "B") {
      block.buy += left;
      block.buys += 1;
      facts.buy += left;
      if (soon) facts.soonBuy += left;
    } else {
      block.sell += left;
      block.sells += 1;
      facts.sell += left;
      if (soon) facts.soonSell += left;
    }
    block.largest = more(block.largest, row);
    facts.largest = more(facts.largest, row);
  }
  return facts;
}

/** The wallets the panel by wallet draws. */
export const TOP_WALLETS = 10;
/** Under this many wallets there is no ranking to draw. */
export const WALLET_MIN = 3;

export interface WalletLeft {
  wallet: string;
  /** What the wallet's running orders still have to buy and to sell, dollars. */
  buy: number;
  sell: number;
  orders: number;
  /** The pairs it has a priced order on, the one with the most left first. */
  pairs: SpotFlowPairRef[];
}

export interface WalletFacts {
  /** The `TOP_WALLETS` with the most left, both sides added, the largest first. */
  top: WalletLeft[];
  /** Wallets with a priced order. */
  wallets: number;
  /** What all the priced orders have left, both sides added. */
  total: number;
  /** The part of it the top wallets have, 0 to 1. */
  topShare: number;
  /** Orders with no price: in no wallet. */
  unpriced: number;
}

/** Who holds what is left to execute: the running orders added up by wallet. `null` with nothing priced left. */
export function walletLeft(rows: readonly LiveOrder[]): WalletFacts | null {
  const held = new Map<string, { buy: number; sell: number; orders: number; pairs: Map<string, { pair: SpotFlowPairRef; left: number }> }>();
  let unpriced = 0;
  for (const row of rows) {
    if (row.leftUsd === null) {
      unpriced += 1;
      continue;
    }
    const own = held.get(row.wallet) ?? { buy: 0, sell: 0, orders: 0, pairs: new Map() };
    held.set(row.wallet, own);
    own.orders += 1;
    if (row.side === "B") own.buy += row.leftUsd;
    else own.sell += row.leftUsd;
    own.pairs.set(row.pair.coin, { pair: row.pair, left: (own.pairs.get(row.pair.coin)?.left ?? 0) + row.leftUsd });
  }
  const all = [...held]
    .map(([wallet, own]) => ({ wallet, buy: own.buy, sell: own.sell, orders: own.orders, pairs: [...own.pairs.values()].sort((a, b) => b.left - a.left).map((entry) => entry.pair) }))
    .sort((a, b) => b.buy + b.sell - (a.buy + a.sell) || a.wallet.localeCompare(b.wallet));
  const sum = (list: readonly WalletLeft[]) => list.reduce((most, row) => most + row.buy + row.sell, 0);
  const total = sum(all);
  if (!(total > 0)) return null;
  const top = all.slice(0, TOP_WALLETS);
  return { top, wallets: all.length, total, topShare: sum(top) / total, unpriced };
}

export interface LengthBounds {
  id: string;
  /** Over `min` minutes, up to `max`, `max` included. Null: no upper bound. */
  min: number;
  max: number | null;
  label: string;
  short: string;
}

export const LENGTHS: readonly LengthBounds[] = [
  { id: "day", min: 0, max: 1_440, label: "Up to 1 day", short: "≤ 1 day" },
  { id: "three", min: 1_440, max: 4_320, label: "1 to 3 days", short: "1-3 days" },
  { id: "five", min: 4_320, max: 7_200, label: "3 to 5 days", short: "3-5 days" },
  { id: "more", min: 7_200, max: null, label: "Over 5 days", short: "> 5 days" },
];

export interface SizeLane extends LengthBounds {
  orders: Array<SpotFlowRunningOrder & { orderedUsd: number }>;
  /** Median ordered size of the lane, dollars. */
  median: number;
}

export interface SizeFacts {
  /** The classes of length that hold an order, shortest first. */
  lanes: SizeLane[];
  drawn: number;
  buys: number;
  sells: number;
  /** Orders with no price: not drawn. */
  unpriced: number;
  /** The smallest and the largest size drawn, dollars. */
  low: number;
  high: number;
}

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/** The size ordered by each running order, by the length it was ordered over. */
export function sizeByLength(rows: readonly SpotFlowRunningOrder[]): SizeFacts {
  // A log scale has no zero: an order worth nothing is left with the unpriced ones.
  const priced = rows.filter((row): row is SpotFlowRunningOrder & { orderedUsd: number } => row.orderedUsd !== null && row.orderedUsd > 0);
  const lanes = LENGTHS.flatMap((bounds): SizeLane[] => {
    const own = priced.filter((row) => row.minutes > bounds.min && (bounds.max === null || row.minutes <= bounds.max));
    return own.length === 0 ? [] : [{ ...bounds, orders: own, median: median(own.map((row) => row.orderedUsd)) }];
  });
  const sizes = lanes.flatMap((lane) => lane.orders.map((row) => row.orderedUsd));
  return {
    lanes,
    drawn: sizes.length,
    buys: lanes.reduce((sum, lane) => sum + lane.orders.filter((row) => row.side === "B").length, 0),
    sells: lanes.reduce((sum, lane) => sum + lane.orders.filter((row) => row.side === "A").length, 0),
    unpriced: rows.length - sizes.length,
    low: sizes.length > 0 ? Math.min(...sizes) : 0,
    high: sizes.length > 0 ? Math.max(...sizes) : 0,
  };
}
