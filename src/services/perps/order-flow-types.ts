import * as z from "@/lib/zod-mini";
import { blockSchema, twapFlowBlockSchema, type Block, type TwapFlowBlock } from "./types";

/**
 * Contract of `GET /perps/order-flow`: the front's own copy of the backend schema (`src/contracts/perps/order-flow.ts`
 * in the API repo). `scripts/check-perps-contract.mjs` parses recorded answers with it.
 *
 * Perpetual markets only (native and HIP-3, never spot or HIP-4) except where a field says otherwise. Money is
 * dollars, times are epoch milliseconds, shares are fractions, absence is `null` and never 0.
 *
 * A TRADE is one trade id of the exchange: it has two fills, a buy and a sell, and is counted once, at the size of
 * one fill. A trade is "large" at one fill of $100,000 or more. The back holds large trades from the moment it
 * started (and from a short gap-fill before): `fills.coverage` says since when each size class is held, and every
 * count and sum of large trades is "of the trades held", never of the whole window unless the coverage is complete.
 */

const nullableNumber = z.nullable(z.number());
const count = z.int();

/** The windows of the large trades. The other four blocks do not depend on it. */
export type OrderFlowWindow = "1h" | "24h";
export const ORDER_FLOW_WINDOWS: readonly OrderFlowWindow[] = ["1h", "24h"];

/** The size classes of a trade, in dollars. A trade of $1,000,000 is in all three. */
export type FillFloor = 100_000 | 500_000 | 1_000_000;
export const FILL_FLOORS: readonly FillFloor[] = [100_000, 500_000, 1_000_000];

const fillFloorSchema = z.union([z.literal(100_000), z.literal(500_000), z.literal(1_000_000)]);
/** `B` is a buy, `A` a sell (Hyperliquid's sides). */
const tradeSideSchema = z.enum(["B", "A"]);
export type TradeSide = z.infer<typeof tradeSideSchema>;

/**
 * One large trade. `takerSide` is the side of the fill that took liquidity (null when not known); `takerBasis` says
 * where it comes from (`flag`: the fill's own flag, `fee`: the higher fee rate of the two fills, an inference).
 * `liquidation` is null when not known. `buyer` and `seller` are the wallets of the two fills, whichever took.
 */
export const largeTradeSchema = z.object({
  tid: z.number(),
  time: count,
  coin: z.string(),
  notionalUsd: z.number(),
  px: z.number(),
  takerSide: z.nullable(tradeSideSchema),
  takerBasis: z.nullable(z.enum(["flag", "fee"])),
  liquidation: z.nullable(z.boolean()),
  /** The direction of the taker's fill ("Open Long", "Close Short"); null when not known. */
  dir: z.nullable(z.string()),
  buyer: z.nullable(z.string()),
  seller: z.nullable(z.string()),
});
export type LargeTrade = z.infer<typeof largeTradeSchema>;

const tradeTotalSchema = z.object({ count, usd: z.number() });
export type TradeTotal = z.infer<typeof tradeTotalSchema>;

/**
 * The trades of one size class and window, in groups that add up to the whole (a trade is in exactly one):
 * `liquidation`; else `takerBuy`; else `takerSell`; else `unclassified` (the taker is not known).
 * `liquidationUnknown` is not a group: it counts the trades whose liquidation flag is not known.
 */
export const fillClassSchema = z.object({
  floorUsd: fillFloorSchema,
  count,
  volumeUsd: z.number(),
  takerBuy: tradeTotalSchema,
  takerSell: tradeTotalSchema,
  liquidation: tradeTotalSchema,
  unclassified: tradeTotalSchema,
  liquidationUnknown: tradeTotalSchema,
  /** takerBuy.count over takerBuy.count + takerSell.count; null when neither has a trade. */
  takerBuyShare: nullableNumber,
  largest: z.nullable(largeTradeSchema),
  /** Time of the oldest and the newest trade of the class held in the window; null without a trade. */
  firstMs: z.nullable(count),
  lastMs: z.nullable(count),
  /** The markets with the most dollars, at most 10. */
  topCoins: z.array(z.object({ coin: z.string(), count, volumeUsd: z.number(), takerBuyUsd: z.number(), takerSellUsd: z.number() })),
  /** The newest trades of the class, newest first, at most 50. */
  newest: z.array(largeTradeSchema),
});
export type FillClass = z.infer<typeof fillClassSchema>;

/** How much of a classification the trades have: `known` for all of them, `partial`, `unavailable` for none. */
const classificationStateSchema = z.enum(["known", "partial", "unavailable"]);

const fillsCoverageSchema = z.object({
  /** The window the figures were asked for (ms) and its start. */
  windowMs: count,
  windowFromMs: count,
  /** The start of what the back holds in full for the smallest class, never before `windowFromMs`. */
  fromMs: count,
  /** Now while the feed is connected; the moment it went down otherwise. */
  toMs: count,
  /** False when the trades held do not cover the whole window yet, for any class. */
  complete: z.boolean(),
  /** The same two figures per class: the larger classes reach further back. */
  classes: z.array(z.object({ floorUsd: fillFloorSchema, fromMs: count, complete: z.boolean() })),
  connected: z.boolean(),
  ring: z.object({ trades: count, rowCap: count, capped: z.boolean(), oldestMs: z.nullable(count) }),
  /** Whether each trade says who took the liquidity, and whether it was a liquidation, for the trades of this window. */
  classification: z.object({ taker: classificationStateSchema, liquidation: classificationStateSchema, trades: count, takerKnown: count, takerInferred: count, liquidationKnown: count }),
});
export type FillsCoverage = z.infer<typeof fillsCoverageSchema>;

export const fillsBlockDataSchema = z.object({
  window: z.enum(["1h", "24h"]),
  classes: z.array(fillClassSchema),
  coverage: fillsCoverageSchema,
});
export type FillsBlockData = z.infer<typeof fillsBlockDataSchema>;

/** How an executed amount was obtained: counted from the live feed, or estimated from the time elapsed. */
export type ExecutedBasis = "live" | "estimate";

/** One running TWAP order. */
export const runningOrderSchema = z.object({
  twapId: count,
  user: z.string(),
  market: z.string(),
  isPerp: z.boolean(),
  side: tradeSideSchema,
  startedMs: count,
  endsMs: count,
  /** The order's size in the base asset, and in dollars at the market's mid (null without a mid). */
  sz: z.number(),
  totalUsd: nullableNumber,
  executedSz: z.number(),
  /** Dollars executed: measured when `basis` is `live`, size x mid of the time elapsed when `estimate`. */
  executedUsd: nullableNumber,
  /** What is left at the mid; null without a mid. */
  remainingUsd: nullableNumber,
  /** Executed over total, 0 to 1. */
  pctDone: z.number(),
  /** The executed amount covers the whole order. False for an estimate and for an order the feed saw only in part. */
  exact: z.boolean(),
  basis: z.enum(["live", "estimate"]),
  midPx: nullableNumber,
});
export type RunningOrder = z.infer<typeof runningOrderSchema>;

/** The running orders of one kind (perpetual or spot), all of them, not only the ones listed. */
export const runningSummarySchema = z.object({
  orders: count,
  buys: count,
  sells: count,
  /** Dollars left to execute at the mids, over the orders that have one. */
  remainingUsd: z.number(),
  buyRemainingUsd: z.number(),
  sellRemainingUsd: z.number(),
  /** Orders with no mid (spot pairs): left out of the dollar figures. */
  withoutMid: count,
  /** Orders whose executed amount is exact. */
  exact: count,
});
export type RunningSummary = z.infer<typeof runningSummarySchema>;

export const runningBlockDataSchema = z.object({
  perp: runningSummarySchema,
  spot: runningSummarySchema,
  /** The largest running orders by what is left, at most 50; orders with no mid come after the others. */
  orders: z.array(runningOrderSchema),
  /** False when the source holds more running orders than the back keeps. */
  complete: z.boolean(),
  live: z.object({ connected: z.boolean(), sinceMs: z.nullable(count) }),
});
export type RunningBlockData = z.infer<typeof runningBlockDataSchema>;

/** The completed-trades summary of one window, with the share of long trades computed. */
export const closedSummarySchema = z.object({
  totalTrades: count,
  totalPnlUsd: z.number(),
  totalFeesUsd: z.number(),
  totalVolumeUsd: z.number(),
  /** The provider's average result in percent; its base is not documented, so it is only passed on. */
  avgPnlPct: nullableNumber,
  /** Null when the provider's figure is not a duration of a closed trade (over a year). */
  avgDurationS: nullableNumber,
  long: z.object({ count, pnlUsd: z.number() }),
  short: z.object({ count, pnlUsd: z.number() }),
  /** Long trades over all trades; null without a trade. */
  longShare: nullableNumber,
  topCoins: z.array(z.object({ coin: z.string(), trades: count, pnlUsd: z.number(), volumeUsd: z.number() })),
});
export type ClosedSummary = z.infer<typeof closedSummarySchema>;

export const closedBlockDataSchema = z.object({
  "24h": z.nullable(closedSummarySchema),
  all: z.nullable(closedSummarySchema),
});
export type ClosedBlockData = z.infer<typeof closedBlockDataSchema>;

/** The realized result of one UTC day over every perpetual market. */
export const pnlDaySchema = z.object({ date: z.string(), pnlUsd: z.number(), markets: count, partial: z.boolean() });
export type PnlDay = z.infer<typeof pnlDaySchema>;

export const pnlBlockDataSchema = z.object({
  days: z.array(pnlDaySchema),
  /** The complete days only (the day in progress is left out): the best and the worst, null with none. */
  best: z.nullable(pnlDaySchema),
  worst: z.nullable(pnlDaySchema),
  /** The 10-day result of the markets that gained most and lost most, 6 each. */
  topGainers: z.array(z.object({ coin: z.string(), pnlUsd: z.number() })),
  topLosers: z.array(z.object({ coin: z.string(), pnlUsd: z.number() })),
  markets: count,
  marketsInGain: count,
  totalPnlUsd: z.number(),
});
export type PnlBlockData = z.infer<typeof pnlBlockDataSchema>;

/** The schema of each block of the answer, by name. */
export const ORDER_FLOW_BLOCK_SCHEMAS = {
  twap: blockSchema(twapFlowBlockSchema),
  running: blockSchema(runningBlockDataSchema),
  fills: blockSchema(fillsBlockDataSchema),
  closed: blockSchema(closedBlockDataSchema),
  pnl: blockSchema(pnlBlockDataSchema),
} as const;

/** The envelope of the answer, outside its blocks. */
export const orderFlowEnvelopeSchema = z.object({
  /** When the answer was built (the back rebuilds it at most every 5 seconds). */
  updatedAt: count,
  window: z.enum(["1h", "24h"]),
});

/** The answer of `GET /perps/order-flow`. Each block is parsed on its own (see `parseOrderFlow`). */
export interface PerpsOrderFlow {
  updatedAt: number;
  window: OrderFlowWindow;
  /** The TWAP orders of the last 24 hours by status and the flow of the finished ones: always 24 hours, whatever the window. */
  twap: Block<TwapFlowBlock>;
  running: Block<RunningBlockData>;
  fills: Block<FillsBlockData>;
  closed: Block<ClosedBlockData>;
  pnl: Block<PnlBlockData>;
}
