import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { SPOT_PAIR_PRICE_REASONS, SPOT_PAIR_VOLUME_REASONS } from "./markets-types";
import { spotPairShape } from "./types";

/**
 * Contract of `GET /spot/order-flow`: the front's own copy of the backend schemas (`src/contracts/spot/order-flow.ts` in
 * the API repo). `scripts/check-spot-contract.mjs` parses the recorded answers with it.
 *
 * Units: sizes (`sz`) are in the pair's BASE token, prices (`px`) in its QUOTE token, every `...Usd` figure and
 * `volume24h` are US dollars, `ofVolume` is a ratio of dollars to dollars (it can pass 1), lengths are minutes, times are
 * epoch milliseconds. A figure that cannot be known is `null` with its reason, never 0. Buying and selling are two
 * figures side by side and are never netted.
 *
 * WHAT IS LEFT TO EXECUTE IS AN ESTIMATE: no executed amount is reported for a running order, and a TWAP slices evenly
 * over its length. Of an order of `sz` started at `startedAt` and ending at `endsAt`, the share left at `t` is
 * `(endsAt - t) / (endsAt - startedAt)` held between 0 and 1; the page recomputes it with its own `t`.
 */

export type { Block };

const time = z.int();
const count = z.int();
const nullableNumber = z.nullable(z.number());

const pair = z.object(spotPairShape);
export type SpotFlowPairRef = z.infer<typeof pair>;

/** Why a pair has no price in dollars: the venue's reading says nothing of it, its book has no mid, or its quote has no price against USDC. */
export const SPOT_FLOW_PRICE_REASONS = [...SPOT_PAIR_PRICE_REASONS, "unpriced_quote"] as const;
export type SpotFlowPriceReason = (typeof SPOT_FLOW_PRICE_REASONS)[number];

/** Why orders have no ratio to the volume: no dollar value, no volume, or nothing traded in 24 hours. */
export const SPOT_FLOW_OF_VOLUME_REASONS = ["no_price", ...SPOT_PAIR_VOLUME_REASONS, "no_trade"] as const;
export type SpotFlowOfVolumeReason = (typeof SPOT_FLOW_OF_VOLUME_REASONS)[number];

const sideSchema = z.enum(["B", "A"]);
export type SpotFlowSide = z.infer<typeof sideSchema>;

const statusSchema = z.enum(["running", "waiting", "finished", "stopped", "error", "other"]);
export type SpotFlowStatusGroup = z.infer<typeof statusSchema>;

/** Dollars bought and sold: `total` is the two added, never one less the other. */
const twoSides = z.object({ buy: z.number(), sell: z.number(), total: z.number() });
export type SpotFlowTwoSides = z.infer<typeof twoSides>;

/** `summary`: the running spot TWAP orders, at the prices of the read. */
const summarySchema = z.object({
  estimatedAt: time,
  orders: count,
  buys: count,
  sells: count,
  wallets: count,
  pairs: count,
  orderedUsd: twoSides,
  leftUsd: twoSides,
  unpricedOrders: count,
  ofVolume: z.object({ ratio: nullableNumber, reason: z.nullable(z.enum(["no_order", "no_volume"])), orderedUsd: z.number(), volume24h: z.number(), pairsLeftOut: count }),
});
export type SpotFlowSummary = z.infer<typeof summarySchema>;

/** One pair with a running order. The dollars are null when the pair has no price, 0 on a side with no order. */
const flowPairSchema = z.object({
  pair,
  buys: count,
  sells: count,
  priceUsd: nullableNumber,
  priceReason: z.nullable(z.enum(SPOT_FLOW_PRICE_REASONS)),
  orderedBuyUsd: nullableNumber,
  orderedSellUsd: nullableNumber,
  leftBuyUsd: nullableNumber,
  leftSellUsd: nullableNumber,
  volume24h: nullableNumber,
  volumeReason: z.nullable(z.enum(SPOT_PAIR_VOLUME_REASONS)),
  ofVolume: nullableNumber,
  ofVolumeReason: z.nullable(z.enum(SPOT_FLOW_OF_VOLUME_REASONS)),
});
export type SpotFlowPair = z.infer<typeof flowPairSchema>;

/** `pairs`: the pairs with a running order, the most left to execute first. */
const pairsSchema = z.object({
  estimatedAt: time,
  rows: z.array(flowPairSchema),
  busiest: z.nullable(z.object({ pair, share: z.number() })),
  largestOfVolume: z.nullable(z.object({ pair, ofVolume: z.number() })),
});
export type SpotFlowPairs = z.infer<typeof pairsSchema>;

/** The orders of one status started in the window. `executedUsd` is null for `running` and `waiting`: not reported. */
const statusShape = { status: statusSchema, orders: count, wallets: count, executedUsd: nullableNumber, avgMinutes: z.number() };
const statusRowSchema = z.object(statusShape);
export type SpotFlowStatusRow = z.infer<typeof statusRowSchema>;

/** Why the orders in error ended so, in the source's words (null: it gives none), the most frequent first. */
const errorReasonSchema = z.object({ reason: z.nullable(z.string()), orders: count });
export type SpotFlowErrorReason = z.infer<typeof errorReasonSchema>;

/** `sz` and `executedSz` are in the pair's base token. */
const pairStatusRowSchema = z.object({ ...statusShape, sz: z.number(), executedSz: z.number() });
export type SpotFlowPairStatusRow = z.infer<typeof pairStatusRowSchema>;

const pairStatusesSchema = z.object({ pair, orders: count, wallets: count, executedUsd: nullableNumber, rows: z.array(pairStatusRowSchema), errorReasons: z.array(errorReasonSchema) });
export type SpotFlowPairStatuses = z.infer<typeof pairStatusesSchema>;

/** `statuses`: what became of the orders STARTED in the window (24 hours, or less when the source was cut). */
const statusesSchema = z.object({
  window: z.object({ from: time, to: time, hours: z.number(), complete: z.boolean() }),
  total: z.object({ orders: count, wallets: count, executedUsd: z.number(), unpricedPairs: count, rows: z.array(statusRowSchema), errorReasons: z.array(errorReasonSchema) }),
  pairs: z.array(pairStatusesSchema),
});
export type SpotFlowStatuses = z.infer<typeof statusesSchema>;

const orderShape = { twapId: count, pair, side: sideSchema, wallet: z.string(), sz: z.number(), minutes: z.number(), startedAt: time, orderedUsd: nullableNumber };

const runningOrderSchema = z.object({
  ...orderShape,
  endsAt: time,
  priceUsd: nullableNumber,
  priceReason: z.nullable(z.enum(SPOT_FLOW_PRICE_REASONS)),
  leftSz: z.number(),
  leftUsd: nullableNumber,
  ofVolume: nullableNumber,
  ofVolumeReason: z.nullable(z.enum(SPOT_FLOW_OF_VOLUME_REASONS)),
});
export type SpotFlowRunningOrder = z.infer<typeof runningOrderSchema>;

const erroredOrderSchema = z.object({ ...orderShape, executedUsd: nullableNumber, reason: z.nullable(z.string()) });
export type SpotFlowErroredOrder = z.infer<typeof erroredOrderSchema>;

/**
 * `orders`: every running order, the most left first. `complete` is false when the source cut its list. `errored`: the
 * newest `perPair` orders in error of each pair out of `total`; null on a copy of the source that does not hold them.
 */
const ordersSchema = z.object({
  estimatedAt: time,
  complete: z.boolean(),
  rows: z.array(runningOrderSchema),
  errored: z.nullable(z.object({ total: count, perPair: count, rows: z.array(erroredOrderSchema) })),
});
export type SpotFlowOrders = z.infer<typeof ordersSchema>;

/** One large trade. `side` is the side that took liquidity, null when the feed did not say. */
const largeTradeSchema = z.object({ tid: z.number(), time, pair, side: z.nullable(sideSchema), px: z.number(), valueUsd: z.number(), buyer: z.nullable(z.string()), seller: z.nullable(z.string()) });
export type SpotFlowLargeTrade = z.infer<typeof largeTradeSchema>;

const tally = z.object({ trades: count, usd: z.number() });
const holeSchema = z.object({ from: time, to: z.nullable(time) });
export type SpotFlowHole = z.infer<typeof holeSchema>;

/** The trades of `floorUsd` and more (a class holds the classes above it). */
const largeClassSchema = z.object({
  floorUsd: z.number(),
  trades: count,
  volumeUsd: z.number(),
  takerBuy: tally,
  takerSell: tally,
  takerUnknown: tally,
  largest: z.nullable(largeTradeSchema),
  newest: z.array(largeTradeSchema),
  pairs: z.array(z.object({ pair, trades: count, volumeUsd: z.number(), takerBuyUsd: z.number(), takerSellUsd: z.number() })),
});
export type SpotFlowLargeClass = z.infer<typeof largeClassSchema>;

/**
 * `large`: the large trades of the last 24 hours. The counts and volumes are those of the trades SEEN: those of the whole
 * window only when `coverage.complete`, else from `seenFrom` and without the `holes`.
 */
const largeSchema = z.object({
  perClass: count,
  coverage: z.object({ from: time, to: time, seenFrom: time, complete: z.boolean(), listening: z.boolean(), capped: z.boolean(), holes: z.array(holeSchema) }),
  classes: z.array(largeClassSchema),
});
export type SpotFlowLarge = z.infer<typeof largeSchema>;

const flowTradeSchema = z.object({ tid: z.number(), time, side: z.nullable(sideSchema), px: z.number(), sz: z.number(), valueUsd: nullableNumber, buyer: z.nullable(z.string()), seller: z.nullable(z.string()) });
export type SpotFlowTrade = z.infer<typeof flowTradeSchema>;

/** `latest`: the latest trades of the busiest pairs. Samples: no total and no ratio is made of them. */
const latestSchema = z.object({
  perPair: count,
  pairs: z.array(z.object({ pair, volume24h: nullableNumber, volumeReason: z.nullable(z.enum(SPOT_PAIR_VOLUME_REASONS)), trades: z.array(flowTradeSchema) })),
  since: time,
  listening: z.boolean(),
  holes: z.array(holeSchema),
});
export type SpotFlowLatest = z.infer<typeof latestSchema>;

export const spotOrderFlowEnvelopeSchema = z.object({ asOf: time });

export const SPOT_ORDER_FLOW_BLOCK_SCHEMAS = {
  summary: blockSchema(summarySchema),
  pairs: blockSchema(pairsSchema),
  statuses: blockSchema(statusesSchema),
  orders: blockSchema(ordersSchema),
  large: blockSchema(largeSchema),
  latest: blockSchema(latestSchema),
};

export type SpotOrderFlow = z.infer<typeof spotOrderFlowEnvelopeSchema> & {
  summary: Block<SpotFlowSummary>;
  pairs: Block<SpotFlowPairs>;
  statuses: Block<SpotFlowStatuses>;
  orders: Block<SpotFlowOrders>;
  large: Block<SpotFlowLarge>;
  latest: Block<SpotFlowLatest>;
};
