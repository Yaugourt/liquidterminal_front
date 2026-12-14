import * as z from "@/lib/zod-mini";
import { hourlyCoverageSchema, hourlyGapSchema } from "./funding-history-types";
import { blockSchema, perSizeSchema, type Block } from "./types";

/**
 * Contract of `GET /perps/liquidity` and `GET /perps/liquidity/history`: the front's own copy of the backend schemas
 * (`src/contracts/perps/liquidity.ts` in the API repo). `scripts/check-perps-contract.mjs` parses recorded answers with it.
 *
 * Units: prices in dollars, depth in dollars, spreads, costs and distances in basis points (1 bp = 0.01 %),
 * `imbalance` a fraction from -1 (all asks) to 1 (all bids), times epoch milliseconds. A figure that cannot be
 * known is `null`, never 0 (a true zero stays 0).
 *
 * What a depth is. Hyperliquid answers 20 levels a side, so the exact book of a busy market reaches only a few
 * basis points from the mid. The back reads up to three books of a market, the exact one and one or two whose
 * levels are buckets of a price range, and takes each band and side from the FINEST book that reaches it. From the
 * exact book (`book: "default"`) a depth is exact and `upperUsd` equals `usd`. From a bucket book `usd` is a LOWER
 * BOUND (a bucket is counted whole only when its far edge is inside the band) and `upperUsd` is the most the side
 * can hold: the true depth is between the two. A band no book reaches on a side is `null`, with a reason.
 */

const nullableNumber = z.nullable(z.number());
const count = z.int();

/** The books a depth is read from, finest first: the exact book, then buckets of 2 or 5 units of the fifth figure, of the fourth, of the third. */
const bookGrainSchema = z.enum(["default", "s5m2", "s5m5", "s4", "s3"]);
export type LiquidityBookGrain = z.infer<typeof bookGrainSchema>;

/** Tier A (the 48 largest markets by open interest) is read every 5 minutes, every other market once an hour. */
const tierSchema = z.enum(["A", "rest"]);
export type LiquidityTier = z.infer<typeof tierSchema>;

/** One side of one band. All three are null together when no book reaches the band on that side. */
const sideSchema = z.object({
  /** Dollars resting within the band: exact when `book` is `default`, a lower bound otherwise. */
  usd: nullableNumber,
  /** The same plus the buckets that straddle the band's edge: the most the side can hold within the band. */
  upperUsd: nullableNumber,
  book: z.nullable(bookGrainSchema),
});
export type LiquiditySide = z.infer<typeof sideSchema>;

/** One band, both sides. `totalUsd` and `imbalance` need both sides. */
const bandSchema = z.object({
  bid: sideSchema,
  ask: sideSchema,
  totalUsd: nullableNumber,
  /** (bid - ask) / (bid + ask), from the `usd` figures. Null when a side is, or when both are 0. */
  imbalance: nullableNumber,
  /** Why a side is null: the band is further out than the books read reach, or the book has no mid. Null when both sides are there. */
  reason: z.nullable(z.string()),
});
export type LiquidityBand = z.infer<typeof bandSchema>;

/** The distances of the three bands from the mid, in basis points. */
export type LiquidityBandBp = 10 | 50 | 100;
export const LIQUIDITY_BANDS: readonly LiquidityBandBp[] = [10, 50, 100];

const bandsSchema = z.object({ "10": bandSchema, "50": bandSchema, "100": bandSchema });
export type LiquidityBands = z.infer<typeof bandsSchema>;

/** The orders the page ranks by. */
export type LiquiditySort = "depth50" | "spread" | "cost100k";
/** `top` is tier A (the 48 largest markets), `all` every market of the list. */
export type LiquidityScope = "top" | "all";

/** A row as the page gets it: the stored read of a market, its name and DEX, whether it is old, and its rank. */
export const liquidityRowSchema = z.object({
  id: z.string(),
  tier: tierSchema,
  /** Mid of the exact book (best bid plus best ask, over two). Null when the book has no two sides. */
  midPx: nullableNumber,
  /** Spread of the exact book in basis points (a bucket book's spread is overstated and is never used). */
  spreadBp: nullableNumber,
  bands: bandsSchema,
  /** Machine codes: the book was empty, one-sided or not valid. Empty for a normal book. */
  reasons: z.array(z.string()),
  /** Hyperliquid's own time of the exact book. */
  bookTimeMs: z.nullable(count),
  /** How many `l2Book` calls the read took (1 to 3). */
  calls: count,
  /** When the read was made (the moment its last call was answered). */
  readAt: count,
  name: z.string(),
  dex: z.nullable(z.string()),
  /** The read is older than two periods of its tier: the provider or the loop is behind for this market. */
  stale: z.boolean(),
  /** Position among the rows that have the sorted figure (1 = deepest, tightest, cheapest). Null when the row has none. */
  rank: z.nullable(count),
});
export type LiquidityRow = z.infer<typeof liquidityRowSchema>;

/** L1: the markets that have a read, sorted, each with its depth, spread and mid. */
export const liquidityRowsSchema = z.object({
  scope: z.enum(["top", "all"]),
  sort: z.enum(["depth50", "spread", "cost100k"]),
  bandsBp: z.tuple([z.literal(10), z.literal(50), z.literal(100)]),
  /** Markets the scope names (the 48 of tier A, or every market of the list) and how many of them have a read. */
  markets: count,
  withRead: count,
  /** Only the markets WITH a read are listed, sorted by `sort`, rows without the figure last, ties by id. */
  rows: z.array(liquidityRowSchema),
});
export type LiquidityRows = z.infer<typeof liquidityRowsSchema>;

/** Sums and the median spread of one group of rows (a DEX, or the whole scope). */
const groupSchema = z.object({
  /** `native`, a HIP-3 DEX's name, or `all`. */
  key: z.string(),
  markets: count,
  /** Median of the spreads (bp) of the markets that have one. */
  medianSpreadBp: nullableNumber,
  /** Sum of the depth within each band over the markets that have BOTH sides of it: a sum of lower bounds when a book is aggregated. */
  depthUsd: z.object({ "10": nullableNumber, "50": nullableNumber, "100": nullableNumber }),
  /** How many markets entered each sum. */
  depthMarkets: z.object({ "10": count, "50": count, "100": count }),
});
export type LiquidityGroup = z.infer<typeof groupSchema>;

/** L2: the aggregates of the rows of the scope. */
export const liquidityGroupsSchema = z.object({
  scope: z.enum(["top", "all"]),
  total: groupSchema,
  /** `native` first, then the HIP-3 DEXs, most markets first. */
  byDex: z.array(groupSchema),
});
export type LiquidityGroups = z.infer<typeof liquidityGroupsSchema>;

/** One market's cost of a market order, or why it has none. */
export const liquidityCostRowSchema = z.object({
  id: z.string(),
  /** Basis points against the mid, the mean of a buy and a sell (the provider's figure is not sided). Null with a `reason`: never 0. */
  costBps: z.nullable(perSizeSchema),
  /** Percent of the hour's minutes in which the recorded book could fill the order. */
  measurablePct: z.nullable(perSizeSchema),
  source: z.nullable(z.enum(["hypedexer", "hyperliquid"])),
  /** When the figures were read upstream. */
  readAt: z.nullable(count),
  stale: z.boolean(),
  /** `LIQUIDITY_COST_EXTENDED_OFF`, `LIQUIDITY_COST_NOT_TIER_A` or `LIQUIDITY_COST_NOT_READ` when `costBps` is null. */
  reason: z.nullable(z.string()),
});
export type LiquidityCostRow = z.infer<typeof liquidityCostRowSchema>;

/** L3: the order cost of the markets of the scope. */
export const liquidityCostSchema = z.object({
  sizesUsd: z.tuple([z.literal(10_000), z.literal(100_000), z.literal(1_000_000)]),
  /** Whether the paid read of the tier A markets beyond the Overview's eight is on: off, only those eight have a cost. */
  extended: z.boolean(),
  /** One entry per market of `rows` (same order), then one per market of the scope that has no read yet. */
  rows: z.array(liquidityCostRowSchema),
});
export type LiquidityCost = z.infer<typeof liquidityCostSchema>;

/** The schema of each block of the answer, by name. */
export const LIQUIDITY_BLOCK_SCHEMAS = {
  rows: blockSchema(liquidityRowsSchema),
  groups: blockSchema(liquidityGroupsSchema),
  cost: blockSchema(liquidityCostSchema),
} as const;

/** The envelope of the answer, outside its blocks. */
export const liquidityEnvelopeSchema = z.object({
  /** When the backend built this answer. */
  updatedAt: count,
  /** Id of the market snapshot the market list comes from. Null when there was none. */
  seq: z.nullable(count),
  scope: z.enum(["top", "all"]),
  sort: z.enum(["depth50", "spread", "cost100k"]),
});

/**
 * The answer of `GET /perps/liquidity`. Each block is parsed on its own (see `parseLiquidity`), so a block that
 * drifts shows its panel in error and never takes the page down.
 */
export interface PerpsLiquidity {
  updatedAt: number;
  seq: number | null;
  scope: LiquidityScope;
  sort: LiquiditySort;
  rows: Block<LiquidityRows>;
  groups: Block<LiquidityGroups>;
  cost: Block<LiquidityCost>;
}

/** The windows of a history request, in hours. */
export type LiquidityHistoryHours = 24 | 168 | 720;

/**
 * One series, as parallel arrays of the same length (one entry per hour, oldest first, the last the latest closed
 * UTC hour). An hour with no figure is `null`, never 0. A depth taken from a bucket book is a lower bound there too.
 */
export const liquiditySeriesSchema = z.object({
  times: z.array(count),
  midPx: z.array(nullableNumber),
  spreadBp: z.array(nullableNumber),
  bid10Usd: z.array(nullableNumber),
  ask10Usd: z.array(nullableNumber),
  bid50Usd: z.array(nullableNumber),
  ask50Usd: z.array(nullableNumber),
  bid100Usd: z.array(nullableNumber),
  ask100Usd: z.array(nullableNumber),
  /** Cost of a market order of $10 K, $100 K, $1 M in basis points; null for a market whose cost is not read (see the live `cost` block). */
  slip10kBp: z.array(nullableNumber),
  slip100kBp: z.array(nullableNumber),
  slip1mBp: z.array(nullableNumber),
  /** Missing hours AFTER the first hour that has a book sample. The hours before it are not gaps: nothing was stored yet (`coverage.firstHourMs`). */
  gaps: z.array(hourlyGapSchema),
  coverage: hourlyCoverageSchema,
});
export type LiquiditySeries = z.infer<typeof liquiditySeriesSchema>;

/** The envelope of `GET /perps/liquidity/history`, outside its block. */
export const liquidityHistoryEnvelopeSchema = z.object({
  updatedAt: count,
  /** The market as the market list names it (`xyz:SOXL`), whatever case the request used. */
  market: z.string(),
  hours: z.union([z.literal(24), z.literal(168), z.literal(720)]),
});

/** The answer of `GET /perps/liquidity/history`: one block, `series`. */
export interface PerpsLiquidityHistory {
  updatedAt: number;
  market: string;
  hours: LiquidityHistoryHours;
  series: Block<LiquiditySeries>;
}

/** The schema of the one block of the history answer. */
export const LIQUIDITY_HISTORY_BLOCK_SCHEMA = blockSchema(liquiditySeriesSchema);
