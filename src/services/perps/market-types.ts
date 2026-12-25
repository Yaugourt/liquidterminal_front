import * as z from "@/lib/zod-mini";
import { hourlyCoverageSchema, hourlyGapSchema } from "./funding-history-types";
import { liquidationChartSchema, liquidationSidesSchema, liquidationTopSchema, liquidationTotalsSchema } from "./liquidations-types";
import { liquidityCostRowSchema, liquidityCostSchema, liquidityRowSchema, liquidityRowsSchema } from "./liquidity-types";
import { closedSummarySchema, fillsBlockDataSchema, runningOrderSchema, runningSummarySchema } from "./order-flow-types";
import { positioningCoinRowSchema } from "./positioning-types";
import { blockSchema, marketRowSchema, twapFlowBlockSchema, type Block } from "./types";

/**
 * Contract of the routes the market page of the Perpetuals section reads (`/perpetuals/[coin]`): the front's own copy
 * of the backend schemas (`src/contracts/perps/market.ts`, `liquidations.ts`, `liquidity.ts` and `positioning.ts` in
 * the API repo). `scripts/check-perps-contract.mjs` parses recorded answers with it.
 *
 * The page is not one assembled answer. The live figures are `GET /perps/market/:id`; each history has its own
 * route (`/perps/price/history`, `/perps/funding/history`, `/perps/oi/history`, `/perps/liquidations/market`,
 * `/perps/liquidity/history`, `/perps/positioning/coin`) and the market's own cut of the liquidity and the
 * positioning lists is `/perps/liquidity/market` and `/perps/positioning/market`. Each part has its own status, so one
 * slow or failing read never holds the others.
 *
 * Same units as every Perpetuals route: money in dollars, changes and shares as fractions, `capUsedPct` in percent,
 * times in epoch milliseconds, absence is `null` and never 0.
 */

const nullableNumber = z.nullable(z.number());
const count = z.int();

/* ------------------------------------------------------------------ */
/* GET /perps/market/:id                                               */
/* ------------------------------------------------------------------ */

/** The windows of the market's large trades. The TWAP tally is always over 24 hours. */
export type MarketWindow = "1h" | "24h";

/** A rank among the markets of one DEX that have the figure; 1 is the largest. */
export const marketRankSchema = z.object({
  /** The perimeter the rank is counted in: `native`, or the HIP-3 DEX the market is listed on. */
  dex: z.string(),
  /** Tradable markets of that DEX. */
  markets: count,
  volumeRank: z.nullable(count),
  volumeRanked: count,
  oiRank: z.nullable(count),
  oiRanked: count,
  /** The market's open interest over the whole DEX's. Null when either is. */
  oiShareOfDex: nullableNumber,
});
export type MarketRank = z.infer<typeof marketRankSchema>;

export const marketRowDataSchema = z.object({
  row: marketRowSchema,
  rank: marketRankSchema,
  /** 24 h volume over open interest; null when either is, or the open interest is 0. */
  volumeOverOi: nullableNumber,
});
export type MarketRowData = z.infer<typeof marketRowDataSchema>;

/** The TWAPs of one market over 24 hours, tallied by status, and the orders running now valued at the market's mid. */
export const marketTwapsDataSchema = z.object({
  coverage: twapFlowBlockSchema.shape.coverage,
  byStatus: twapFlowBlockSchema.shape.byStatus,
  started: count,
  executedUsd: z.number(),
  /** The finished and stopped ones: their orders, distinct wallets and dollars bought and sold. */
  flow: z.object({ orders: count, users: count, boughtUsd: z.number(), soldUsd: z.number(), netUsd: z.number() }),
  running: count,
  remaining: runningSummarySchema,
  /** The running orders of this market, the largest by what is left first, at most 50. */
  orders: z.array(runningOrderSchema),
  /** False when the source holds more running TWAPs than the view keeps. */
  ordersComplete: z.boolean(),
  live: z.object({ connected: z.boolean(), sinceMs: z.nullable(count) }),
});
export type MarketTwapsData = z.infer<typeof marketTwapsDataSchema>;

/** The completed-trades summary of one market over all time (no winner share: the provider has none). */
export const marketClosedDataSchema = z.object({ window: z.literal("all"), summary: z.omit(closedSummarySchema, { topCoins: true }) });
export type MarketClosedData = z.infer<typeof marketClosedDataSchema>;

export const marketEventKindSchema = z.enum(["listed", "delisted", "leverage", "cap_hit", "cap_exit", "isolated_only"]);
export type MarketEventKind = z.infer<typeof marketEventKindSchema>;

/**
 * One change a market went through. `from` and `to` are the values before and after, as text: the maximum leverage,
 * `true` or `false` for isolated-only, the open interest in dollars when a cap was reached or left; null where the
 * kind has none.
 */
export const marketEventSchema = z.object({
  /** The minute the change was seen in. */
  time: count,
  kind: marketEventKindSchema,
  from: z.nullable(z.string()),
  to: z.nullable(z.string()),
});
export type MarketEvent = z.infer<typeof marketEventSchema>;

export const marketEventsDataSchema = z.object({
  /** The last changes, newest first, at most 20. */
  rows: z.array(marketEventSchema),
  limit: count,
  /** When the journal began: a market with no event has had no change since then. Null while no first state is stored. */
  since: z.nullable(count),
});
export type MarketEventsData = z.infer<typeof marketEventsDataSchema>;

/** The schema of each block of the market answer, by name. */
export const MARKET_BLOCK_SCHEMAS = {
  row: blockSchema(marketRowDataSchema),
  trades: blockSchema(fillsBlockDataSchema),
  twaps: blockSchema(marketTwapsDataSchema),
  closed: blockSchema(marketClosedDataSchema),
  events: blockSchema(marketEventsDataSchema),
} as const;

/** The envelope of the market answer, outside its blocks. */
export const marketEnvelopeSchema = z.object({
  /** When the backend built this answer (at most every 5 seconds). */
  updatedAt: count,
  /** The market as the market list spells it (`xyz:SOXL`), whatever case the request used. */
  market: z.string(),
  window: z.enum(["1h", "24h"]),
});

/** The answer of `GET /perps/market/:id`. Each block is parsed on its own (see `parseMarket`). */
export interface PerpsMarket {
  updatedAt: number;
  market: string;
  window: MarketWindow;
  row: Block<MarketRowData>;
  trades: Block<z.infer<typeof fillsBlockDataSchema>>;
  twaps: Block<MarketTwapsData>;
  closed: Block<MarketClosedData>;
  events: Block<MarketEventsData>;
}

/* ------------------------------------------------------------------ */
/* GET /perps/price/history                                            */
/* ------------------------------------------------------------------ */

/** The windows of the price line, in hours. */
export type PriceHistoryHours = 24 | 168 | 720;

/**
 * One market's mark price by the hour, as parallel arrays (oldest first). It is our own sample of the mark at the end
 * of each hour, not a candle: no open, high or low. An hour with no sample is `null`, never filled in.
 */
export const markPriceSeriesSchema = z.object({
  times: z.array(count),
  markPx: z.array(nullableNumber),
  /** Missing hours AFTER the first hour that has a price. The hours before it are not gaps. */
  gaps: z.array(hourlyGapSchema),
  coverage: hourlyCoverageSchema,
});
export type MarkPriceSeries = z.infer<typeof markPriceSeriesSchema>;

export const PRICE_HISTORY_BLOCK_SCHEMA = blockSchema(markPriceSeriesSchema);

export const priceHistoryEnvelopeSchema = z.object({
  updatedAt: count,
  market: z.string(),
  hours: z.union([z.literal(24), z.literal(168), z.literal(720)]),
});

/** The answer of `GET /perps/price/history`: one block, `series`. */
export interface PerpsPriceHistory {
  updatedAt: number;
  market: string;
  hours: PriceHistoryHours;
  series: Block<MarkPriceSeries>;
}

/* ------------------------------------------------------------------ */
/* GET /perps/liquidations/market                                      */
/* ------------------------------------------------------------------ */

/** The windows of one market's liquidations. */
export type MarketLiquidationsWindow = "24h" | "7d" | "30d";

export const MARKET_LIQUIDATIONS_BLOCK_SCHEMAS = {
  totals: blockSchema(liquidationTotalsSchema),
  sides: blockSchema(liquidationSidesSchema),
  top: blockSchema(liquidationTopSchema),
  chart: blockSchema(liquidationChartSchema),
} as const;

export const marketLiquidationsEnvelopeSchema = z.object({
  updatedAt: count,
  /** The market's id as asked, in the spelling of the market list. */
  market: z.string(),
  window: z.enum(["24h", "7d", "30d"]),
  /** Time of the latest liquidation recorded on any market, epoch ms; null when none is. Absent from an API older than the feed rule. */
  lastEventAt: z.optional(z.nullable(count)),
});

/** The answer of `GET /perps/liquidations/market`: one market, one window, the blocks of the Liquidations tab that apply to one market. */
export interface PerpsMarketLiquidations {
  updatedAt: number;
  market: string;
  window: MarketLiquidationsWindow;
  lastEventAt?: number | null;
  totals: Block<z.infer<typeof liquidationTotalsSchema>>;
  sides: Block<z.infer<typeof liquidationSidesSchema>>;
  top: Block<z.infer<typeof liquidationTopSchema>>;
  chart: Block<z.infer<typeof liquidationChartSchema>>;
}

/* ------------------------------------------------------------------ */
/* GET /perps/liquidity/market                                         */
/* ------------------------------------------------------------------ */

/** One market's own row of the liquidity list, with what its rank is counted among. */
export const liquidityMarketRowSchema = z.object({
  sort: z.enum(["depth50", "spread", "cost100k"]),
  bandsBp: liquidityRowsSchema.shape.bandsBp,
  /** Markets of the list and how many have a read: what the rank is counted among. */
  markets: count,
  withRead: count,
  ranked: count,
  row: liquidityRowSchema,
});
export type LiquidityMarketRow = z.infer<typeof liquidityMarketRowSchema>;

export const liquidityMarketCostSchema = z.object({
  sizesUsd: liquidityCostSchema.shape.sizesUsd,
  extended: z.boolean(),
  row: liquidityCostRowSchema,
});
export type LiquidityMarketCost = z.infer<typeof liquidityMarketCostSchema>;

export const LIQUIDITY_MARKET_BLOCK_SCHEMAS = {
  row: blockSchema(liquidityMarketRowSchema),
  cost: blockSchema(liquidityMarketCostSchema),
} as const;

export const liquidityMarketEnvelopeSchema = z.object({
  updatedAt: count,
  seq: z.nullable(count),
  market: z.string(),
  sort: z.enum(["depth50", "spread", "cost100k"]),
});

/** The answer of `GET /perps/liquidity/market`: the market's spread, depth and order cost now. */
export interface PerpsLiquidityMarket {
  updatedAt: number;
  seq: number | null;
  market: string;
  sort: "depth50" | "spread" | "cost100k";
  row: Block<LiquidityMarketRow>;
  cost: Block<LiquidityMarketCost>;
}

/* ------------------------------------------------------------------ */
/* GET /perps/positioning/market                                       */
/* ------------------------------------------------------------------ */

/**
 * What the cohort holds on one native coin at the loop's last reading: its row of the Positioning tab's coin table
 * and its place among the coins the cohort holds. `row` is null when the cohort holds nothing on the coin: an answer,
 * not a gap.
 */
export const positioningMarketSchema = z.object({
  row: z.nullable(positioningCoinRowSchema),
  /** Position by gross exposure among the coins the cohort holds (1 = the largest). Null without a row. */
  rank: z.nullable(count),
  coins: count,
  tradersScanned: count,
  cohortSize: count,
  /** Wallets a coin needs to have an hourly history. */
  minTraders: count,
  oiReadAt: z.nullable(count),
});
export type PositioningMarket = z.infer<typeof positioningMarketSchema>;

export const POSITIONING_MARKET_BLOCK_SCHEMA = blockSchema(positioningMarketSchema);

export const positioningMarketEnvelopeSchema = z.object({
  /** The loop's reading; null when there is no copy. */
  updatedAt: z.nullable(count),
  market: z.string(),
});

/** The answer of `GET /perps/positioning/market`: one block, `now`. HIP-3 markets answer `unavailable` (`POSITIONING_COIN_NOT_COVERED`). */
export interface PerpsPositioningMarket {
  updatedAt: number | null;
  market: string;
  now: Block<PositioningMarket>;
}
