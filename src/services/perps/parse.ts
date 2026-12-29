import type * as z from "@/lib/zod-mini";
import { FUNDING_BLOCK_SCHEMAS, fundingEnvelopeSchema, type PerpsFunding } from "./funding-types";
import { FUNDING_HEAT_BLOCK_SCHEMA, FUNDING_HISTORY_BLOCK_SCHEMA, fundingHeatEnvelopeSchema, fundingHistoryEnvelopeSchema, type PerpsFundingHeat, type PerpsFundingHistory } from "./funding-history-types";
import {
  POSITIONING_BLOCK_SCHEMAS,
  POSITIONING_COIN_BLOCK_SCHEMA,
  POSITIONING_HIP3_BLOCK_SCHEMA,
  POSITIONING_LEADERBOARD_BLOCK_SCHEMA,
  positioningCoinEnvelopeSchema,
  positioningEnvelopeSchema,
  positioningHip3EnvelopeSchema,
  positioningLeaderboardEnvelopeSchema,
  type PerpsPositioning,
  type PerpsPositioningCoin,
  type PerpsPositioningHip3Leaderboard,
  type PerpsPositioningLeaderboard,
} from "./positioning-types";
import { LIQUIDITY_BLOCK_SCHEMAS, LIQUIDITY_HISTORY_BLOCK_SCHEMA, liquidityEnvelopeSchema, liquidityHistoryEnvelopeSchema, type PerpsLiquidity, type PerpsLiquidityHistory } from "./liquidity-types";
import {
  LIQUIDITY_MARKET_BLOCK_SCHEMAS,
  liquidityMarketEnvelopeSchema,
  MARKET_BLOCK_SCHEMAS,
  MARKET_LIQUIDATIONS_BLOCK_SCHEMAS,
  marketEnvelopeSchema,
  marketLiquidationsEnvelopeSchema,
  POSITIONING_MARKET_BLOCK_SCHEMA,
  positioningMarketEnvelopeSchema,
  PRICE_HISTORY_BLOCK_SCHEMA,
  priceHistoryEnvelopeSchema,
  type PerpsLiquidityMarket,
  type PerpsMarket,
  type PerpsMarketLiquidations,
  type PerpsPositioningMarket,
  type PerpsPriceHistory,
} from "./market-types";
import { ORDER_FLOW_BLOCK_SCHEMAS, orderFlowEnvelopeSchema, type PerpsOrderFlow } from "./order-flow-types";
import { OI_BLOCK_SCHEMAS, OI_HISTORY_BLOCK_SCHEMA, oiEnvelopeSchema, oiHistoryEnvelopeSchema, type PerpsOi, type PerpsOiHistory } from "./oi-types";
import { LIQUIDATIONS_BLOCK_SCHEMAS, liquidationsEnvelopeSchema, type PerpsLiquidations } from "./liquidations-types";
import { OVERVIEW_BLOCK_SCHEMAS, overviewEnvelopeSchema, type Block, type PerpsOverview } from "./types";

/**
 * Reasons given to a block whose data does not fit the contract. The panel
 * reads it as an unavailable block: it shows its error state with a retry,
 * and the other panels are not touched.
 */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

/**
 * Reads the `data` of a `GET /perps/overview` answer. The envelope (`updatedAt`,
 * `seq`) must be right or this throws; each block is checked on its own, and a
 * block that does not fit the contract becomes an unavailable one instead of
 * failing the whole page.
 */
export function parseOverview(raw: unknown): PerpsOverview {
  const envelope = overviewEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = OVERVIEW_BLOCK_SCHEMAS;
  return {
    ...envelope,
    ribbon: read(s.ribbon, "ribbon"),
    moves: read(s.moves, "moves"),
    funding: read(s.funding, "funding"),
    largest: read(s.largest, "largest"),
    categories: read(s.categories, "categories"),
    dexes: read(s.dexes, "dexes"),
    orderCost: read(s.orderCost, "orderCost"),
    liquidations: read(s.liquidations, "liquidations"),
    twapFlow: read(s.twapFlow, "twapFlow"),
    revenue: read(s.revenue, "revenue"),
  };
}

/** Reads one block of an answer by name: the block, or an unavailable one when it does not fit its schema. */
function blockReader(raw: unknown) {
  const blocks = (raw ?? {}) as Record<string, unknown>;
  return <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
}

/** Reads the `data` of a `GET /perps/liquidations` answer, a block at a time like `parseOverview`. */
export function parseLiquidations(raw: unknown): PerpsLiquidations {
  const envelope = liquidationsEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = LIQUIDATIONS_BLOCK_SCHEMAS;
  return {
    ...envelope,
    totals: read(s.totals, "totals"),
    sides: read(s.sides, "sides"),
    byMarket: read(s.byMarket, "byMarket"),
    classes: read(s.classes, "classes"),
    top: read(s.top, "top"),
    cascades: read(s.cascades, "cascades"),
    chart: read(s.chart, "chart"),
    quality: read(s.quality, "quality"),
  };
}

/** Reads the `data` of a `GET /perps/funding` answer, a block at a time like `parseOverview`. */
export function parseFunding(raw: unknown): PerpsFunding {
  const envelope = fundingEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = FUNDING_BLOCK_SCHEMAS;
  return {
    ...envelope,
    headline: read(s.headline, "headline"),
    lists: read(s.lists, "lists"),
    paid: read(s.paid, "paid"),
    pairs: read(s.pairs, "pairs"),
    cuts: read(s.cuts, "cuts"),
    flips: read(s.flips, "flips"),
    averages: read(s.averages, "averages"),
  };
}

/** Reads the `data` of a `GET /perps/funding/heat` answer: the envelope must be right, the grid block becomes unavailable when it does not fit. */
export function parseFundingHeat(raw: unknown): PerpsFundingHeat {
  const envelope = fundingHeatEnvelopeSchema.parse(raw);
  return { ...envelope, grid: blockReader(raw)(FUNDING_HEAT_BLOCK_SCHEMA, "grid") };
}

/** Reads the `data` of a `GET /perps/funding/history` answer, the same way. */
export function parseFundingHistory(raw: unknown): PerpsFundingHistory {
  const envelope = fundingHistoryEnvelopeSchema.parse(raw);
  return { ...envelope, series: blockReader(raw)(FUNDING_HISTORY_BLOCK_SCHEMA, "series") };
}

/** Reads the `data` of a `GET /perps/oi` answer, a block at a time like `parseOverview`. */
export function parseOi(raw: unknown): PerpsOi {
  const envelope = oiEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = OI_BLOCK_SCHEMAS;
  return {
    ...envelope,
    ribbon: read(s.ribbon, "ribbon"),
    byDex: read(s.byDex, "byDex"),
    byCategory: read(s.byCategory, "byCategory"),
    concentration: read(s.concentration, "concentration"),
    movers: read(s.movers, "movers"),
    atCap: read(s.atCap, "atCap"),
    limits: read(s.limits, "limits"),
    markets: read(s.markets, "markets"),
    // A backend that does not send the block yet: no block, so no panel (not a mismatch).
    split: "split" in (raw as object) ? read(s.split, "split") : undefined,
  };
}

/** Reads the `data` of a `GET /perps/oi/history` answer: the envelope must be right, the series block becomes unavailable when it does not fit. */
export function parseOiHistory(raw: unknown): PerpsOiHistory {
  const envelope = oiHistoryEnvelopeSchema.parse(raw);
  return { ...envelope, series: blockReader(raw)(OI_HISTORY_BLOCK_SCHEMA, "series") };
}

/** Reads the `data` of a `GET /perps/positioning` answer, a block at a time like `parseOverview`. */
export function parsePositioning(raw: unknown): PerpsPositioning {
  const envelope = positioningEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = POSITIONING_BLOCK_SCHEMAS;
  return {
    ...envelope,
    totals: read(s.totals, "totals"),
    coins: read(s.coins, "coins"),
    cohort: read(s.cohort, "cohort"),
    members: read(s.members, "members"),
    history: read(s.history, "history"),
  };
}

/** Reads the `data` of a `GET /perps/positioning/coin` answer: the envelope must be right, the series block becomes unavailable when it does not fit. */
export function parsePositioningCoin(raw: unknown): PerpsPositioningCoin {
  const envelope = positioningCoinEnvelopeSchema.parse(raw);
  return { ...envelope, series: blockReader(raw)(POSITIONING_COIN_BLOCK_SCHEMA, "series") };
}

/** Reads the `data` of a `GET /perps/positioning/leaderboard` answer, the same way (its one block is `ranking`). */
export function parsePositioningLeaderboard(raw: unknown): PerpsPositioningLeaderboard {
  const envelope = positioningLeaderboardEnvelopeSchema.parse(raw);
  return { ...envelope, ranking: blockReader(raw)(POSITIONING_LEADERBOARD_BLOCK_SCHEMA, "ranking") };
}

/** Reads the `data` of a `GET /perps/positioning/hip3-leaderboard` answer, the same way. */
export function parsePositioningHip3Leaderboard(raw: unknown): PerpsPositioningHip3Leaderboard {
  const envelope = positioningHip3EnvelopeSchema.parse(raw);
  return { ...envelope, ranking: blockReader(raw)(POSITIONING_HIP3_BLOCK_SCHEMA, "ranking") };
}

/** Reads the `data` of a `GET /perps/order-flow` answer, a block at a time like `parseOverview`. */
export function parseOrderFlow(raw: unknown): PerpsOrderFlow {
  const envelope = orderFlowEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = ORDER_FLOW_BLOCK_SCHEMAS;
  return {
    ...envelope,
    twap: read(s.twap, "twap"),
    running: read(s.running, "running"),
    fills: read(s.fills, "fills"),
    closed: read(s.closed, "closed"),
    pnl: read(s.pnl, "pnl"),
  };
}

/** Reads the `data` of a `GET /perps/liquidity` answer, a block at a time like `parseOverview`. */
export function parseLiquidity(raw: unknown): PerpsLiquidity {
  const envelope = liquidityEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = LIQUIDITY_BLOCK_SCHEMAS;
  return { ...envelope, rows: read(s.rows, "rows"), groups: read(s.groups, "groups"), cost: read(s.cost, "cost") };
}

/** Reads the `data` of a `GET /perps/liquidity/history` answer: the envelope must be right, the series block becomes unavailable when it does not fit. */
export function parseLiquidityHistory(raw: unknown): PerpsLiquidityHistory {
  const envelope = liquidityHistoryEnvelopeSchema.parse(raw);
  return { ...envelope, series: blockReader(raw)(LIQUIDITY_HISTORY_BLOCK_SCHEMA, "series") };
}

/** Reads the `data` of a `GET /perps/market/:id` answer, a block at a time like `parseOverview`. */
export function parseMarket(raw: unknown): PerpsMarket {
  const envelope = marketEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = MARKET_BLOCK_SCHEMAS;
  return { ...envelope, row: read(s.row, "row"), trades: read(s.trades, "trades"), twaps: read(s.twaps, "twaps"), closed: read(s.closed, "closed"), events: read(s.events, "events") };
}

/** Reads the `data` of a `GET /perps/price/history` answer: the envelope must be right, the series block becomes unavailable when it does not fit. */
export function parsePriceHistory(raw: unknown): PerpsPriceHistory {
  const envelope = priceHistoryEnvelopeSchema.parse(raw);
  return { ...envelope, series: blockReader(raw)(PRICE_HISTORY_BLOCK_SCHEMA, "series") };
}

/** Reads the `data` of a `GET /perps/liquidations/market` answer, a block at a time. */
export function parseMarketLiquidations(raw: unknown): PerpsMarketLiquidations {
  const envelope = marketLiquidationsEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = MARKET_LIQUIDATIONS_BLOCK_SCHEMAS;
  return { ...envelope, totals: read(s.totals, "totals"), sides: read(s.sides, "sides"), top: read(s.top, "top"), chart: read(s.chart, "chart") };
}

/** Reads the `data` of a `GET /perps/liquidity/market` answer, a block at a time. */
export function parseLiquidityMarket(raw: unknown): PerpsLiquidityMarket {
  const envelope = liquidityMarketEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = LIQUIDITY_MARKET_BLOCK_SCHEMAS;
  return { ...envelope, row: read(s.row, "row"), cost: read(s.cost, "cost") };
}

/** Reads the `data` of a `GET /perps/positioning/market` answer: the envelope must be right, the `now` block becomes unavailable when it does not fit. */
export function parsePositioningMarket(raw: unknown): PerpsPositioningMarket {
  const envelope = positioningMarketEnvelopeSchema.parse(raw);
  return { ...envelope, now: blockReader(raw)(POSITIONING_MARKET_BLOCK_SCHEMA, "now") };
}
