import * as z from "@/lib/zod-mini";

/**
 * Contract of the Perpetuals routes (`GET /perps/overview`, `/perps/markets`,
 * `/perps/series`): the front's own copy of the backend schemas
 * (`src/contracts/perps/*.ts` in the API repo). The types are inferred from the
 * schemas, and `scripts/check-perps-contract.mjs` parses the answers the backend
 * recorded with them, so a drift between the two repos fails loudly.
 *
 * Units, the same everywhere:
 * - prices and dollar amounts: plain numbers, no rounding;
 * - `chg24h`, `chg7d`, `premium`, every share and every `fundingRate`: fractions (0.01 is 1 %);
 * - `fundingYr` and `capUsedPct`: percent (10.95 is 10.95 %), as the screens print them;
 * - `costBps` and `spreadBps`: basis points; `measurablePct`: percent 0 to 100;
 * - times are epoch milliseconds;
 * - absence is `null`, never 0. A true zero stays 0.
 */

const nullableNumber = z.nullable(z.number());
const nullableCount = z.nullable(z.int());
const count = z.int();

/* ------------------------------------------------------------------ */
/* Status of a block, a figure, an answer                              */
/* ------------------------------------------------------------------ */

/** `stale`: the oldest input is older than three times its cadence. `partial`: an input has no copy. `unavailable`: no input at all. */
export const perpsStatusSchema = z.enum(["ok", "stale", "partial", "unavailable"]);
export type PerpsStatus = z.infer<typeof perpsStatusSchema>;

/** Where a figure was read: Hyperliquid, the data indexer (HypeDexer), or our own database. */
export const perpsSourceSchema = z.enum(["hyperliquid", "hypedexer", "liquidterminal"]);

/** A block of the overview: one panel's worth of data with its own status and read time. */
export interface Block<T> {
  status: PerpsStatus;
  /** When the oldest input of the block was read upstream, never when the answer was built. */
  readAt: number | null;
  source: z.infer<typeof perpsSourceSchema>[];
  /** Machine codes that say why a block is not `ok`. Never printed as a sentence. */
  reasons: string[];
  /** Null exactly when `status` is `unavailable`. */
  data: T | null;
}

export function blockSchema<T extends z.ZodMiniType>(data: T): z.ZodMiniType<Block<z.infer<T>>> {
  const shape: z.ZodMiniType = z.object({
    status: perpsStatusSchema,
    readAt: z.nullable(z.int()),
    source: z.array(perpsSourceSchema),
    reasons: z.array(z.string()),
    data: z.nullable(data),
  });
  return shape.check(
    z.refine(
      (raw) => {
        const block = raw as { status: string; data: unknown };
        return (block.status === "unavailable") === (block.data === null);
      },
      { message: "data is null exactly when the block is unavailable" },
    ),
  ) as z.ZodMiniType<Block<z.infer<T>>>;
}

/* ------------------------------------------------------------------ */
/* Market rows and the figures computed from them                      */
/* ------------------------------------------------------------------ */

/** One tradable market, native or HIP-3. */
export const marketRowSchema = z.object({
  /** The market's id as Hyperliquid names it: `BTC`, `xyz:SOXL`. */
  id: z.string(),
  /** The id without the DEX prefix: `SOXL`. */
  name: z.string(),
  /** The HIP-3 DEX; null for a native market. */
  dex: z.nullable(z.string()),
  /** Lower-case category key; natives are `crypto`; null while there is no category copy. */
  category: z.nullable(z.string()),
  markPx: nullableNumber,
  prevDayPx: nullableNumber,
  /** mark / prevDayPx - 1. */
  chg24h: nullableNumber,
  /** mark / open of the first hourly candle 7 days back - 1. Null for a market with no line. */
  chg7d: nullableNumber,
  volume24hUsd: nullableNumber,
  /** Open interest in dollars: base units x mark. */
  oiUsd: nullableNumber,
  /** Hourly funding rate. */
  fundingRate: nullableNumber,
  /** Hourly rate x 8,760, in percent. */
  fundingYr: nullableNumber,
  premium: nullableNumber,
  oraclePx: nullableNumber,
  midPx: nullableNumber,
  /** Prices of Hyperliquid's impact notional: [bid side, ask side]. */
  impactPxs: z.nullable(z.tuple([z.number(), z.number()])),
  /** 24 h volume in the market's own unit. */
  dayBaseVlm: nullableNumber,
  maxLeverage: nullableNumber,
  onlyIsolated: z.nullable(z.boolean()),
  /** Open interest cap in dollars; null for a native market and without a caps copy. */
  capUsd: nullableNumber,
  /** oiUsd / capUsd, in percent. */
  capUsedPct: nullableNumber,
  /** Listed by Hyperliquid as at its open interest cap. Null: not known, which is not false. */
  atCap: z.nullable(z.boolean()),
  /** True when no live frame was available and the row was built from the data API's last tour. */
  stale: z.boolean(),
});
export type MarketRow = z.infer<typeof marketRowSchema>;

/** Weighted average, weighted median and the leave-one-out test of the headline rule. */
export const weightedStatsSchema = z.object({
  /** Samples that entered the figures. */
  n: count,
  avg: nullableNumber,
  med: nullableNumber,
  /** True when removing one market flips the sign of the average or moves it by more than half its value. */
  flip: z.boolean(),
  /** The market whose removal moves the average most, and the average without it. */
  influencer: z.nullable(z.object({ id: z.string(), without: z.number() })),
  /** What the screen leads with: the median when `flip`, the average otherwise. */
  head: nullableNumber,
  headKind: z.nullable(z.enum(["avg", "med"])),
});
export type WeightedStats = z.infer<typeof weightedStatsSchema>;

export const groupStatsSchema = z.object({ markets: count, stats: weightedStatsSchema });
export type GroupStats = z.infer<typeof groupStatsSchema>;

export const dexSummarySchema = z.object({
  /** The DEX's name, `native` for the main one. */
  dex: z.string(),
  volumeUsd: nullableNumber,
  oiUsd: nullableNumber,
  markets: count,
  /** Share of the HIP-3 volume; null for the native entry. */
  volumeShare: nullableNumber,
  oiShare: nullableNumber,
  /** Full name (`XYZ`, `Markets by Kinetiq`); `Hyperliquid` for the main DEX; null when the caps copy is missing. */
  fullName: z.nullable(z.string()),
  /** Tradable markets of this DEX at their open interest cap; null when the DEX's list was not read. */
  atCap: z.nullable(z.array(z.string())),
});
export type DexSummary = z.infer<typeof dexSummarySchema>;

/** Tradable markets at their open interest cap. */
export const atCapSummarySchema = z.object({
  count,
  /** Market ids, largest open interest first. */
  markets: z.array(z.string()),
  /** False when a DEX's list was not read: the count is then a lower bound. */
  complete: z.boolean(),
});
export type AtCapSummary = z.infer<typeof atCapSummarySchema>;

/** One category (O5). */
export const categorySummarySchema = z.object({
  /** Lower-case key: `crypto`, `stocks`, `indices`, ... and `other`. */
  key: z.string(),
  markets: count,
  volumeUsd: nullableNumber,
  nativeVolumeUsd: nullableNumber,
  hip3VolumeUsd: nullableNumber,
  oiUsd: nullableNumber,
  /** This category's part of the volume of every category, a fraction. */
  volumeShare: nullableNumber,
  /** 24 h change weighted by volume, a fraction. */
  move: nullableNumber,
  /** How many markets `move` is made of. */
  moveMarkets: count,
});
export type CategorySummary = z.infer<typeof categorySummarySchema>;

/* ------------------------------------------------------------------ */
/* Order cost (O7)                                                     */
/* ------------------------------------------------------------------ */

export const perSizeSchema = z.object({ usd10k: nullableNumber, usd100k: nullableNumber, usd1m: nullableNumber });
export type PerSize = z.infer<typeof perSizeSchema>;

/** One market's row: the cost of a market order of $10K, $100K and $1M. */
export const orderCostRowSchema = z.object({
  id: z.string(),
  dex: z.nullable(z.string()),
  /** `hypedexer`: the recorded book, an hourly average; `hyperliquid`: one `l2Book` read (20 levels a side). */
  source: z.enum(["hypedexer", "hyperliquid"]),
  hourStart: nullableCount,
  minutes: nullableCount,
  midPx: nullableNumber,
  spreadBps: nullableNumber,
  /** Basis points; null when the order is larger than the recorded book: not a cost of 0. */
  costBps: perSizeSchema,
  /** Percent 0 to 100 of the minutes in which the book was deep enough. */
  measurablePct: perSizeSchema,
  readAt: count,
});
export type OrderCostRow = z.infer<typeof orderCostRowSchema>;

export const orderCostBlockSchema = z.object({
  sizesUsd: z.tuple([z.literal(10_000), z.literal(100_000), z.literal(1_000_000)]),
  /** Largest 24 h volume first. */
  rows: z.array(orderCostRowSchema),
  /** The markets wanted that have no row. */
  missing: z.array(z.string()),
  /** The rows with the highest and the lowest cost of $1M; null when no row has one. */
  mostExpensive: z.nullable(z.object({ id: z.string(), costBps: z.number() })),
  cheapest: z.nullable(z.object({ id: z.string(), costBps: z.number() })),
});
export type OrderCostBlock = z.infer<typeof orderCostBlockSchema>;

/* ------------------------------------------------------------------ */
/* TWAP (O1 cell, O9)                                                  */
/* ------------------------------------------------------------------ */

const twapGroupSchema = z.object({ n: count, usd: z.number() });
const twapByStatusSchema = z.object({
  running: twapGroupSchema,
  waiting: twapGroupSchema,
  finished: twapGroupSchema,
  stopped: twapGroupSchema,
  error: twapGroupSchema,
  other: twapGroupSchema,
  /** Ended in error with nothing executed: refused at its start, counted apart (absent from an older back). */
  refused: z.optional(twapGroupSchema),
});
export type TwapByStatus = z.infer<typeof twapByStatusSchema>;

/** How much of the window the rows cover: on a day with more TWAPs than the source reads, `complete` is false. */
const twapCoverageSchema = z.object({
  complete: z.boolean(),
  fromMs: count,
  /** Hours the rows cover, 24 at most. */
  hours: z.number(),
  rowsRead: count,
  rowCap: count,
});
export type TwapCoverage = z.infer<typeof twapCoverageSchema>;

/** The ribbon's cell: TWAPs of the last 24 hours, perpetual markets only. */
export const twapCellSchema = z.object({
  /** Started in the window, the orders refused at their start left out. */
  started: count,
  /** Refused at their start (an error with nothing executed), counted apart. */
  refused: z.optional(count),
  executedUsd: z.number(),
  running: count,
  waiting: count,
  errors: z.object({ n: count, share: nullableNumber }),
  hours: z.number(),
  complete: z.boolean(),
});
export type TwapCell = z.infer<typeof twapCellSchema>;

const twapTopRowSchema = z.object({ id: z.string(), boughtUsd: z.number(), soldUsd: z.number(), netUsd: z.number(), orders: count });
export type TwapTopRow = z.infer<typeof twapTopRowSchema>;

export const twapFlowBlockSchema = z.object({
  coverage: twapCoverageSchema,
  byStatus: twapByStatusSchema,
  started: count,
  refused: z.optional(count),
  executedUsd: z.number(),
  running: count,
  orders: count,
  users: count,
  markets: count,
  boughtUsd: z.number(),
  soldUsd: z.number(),
  netUsd: z.number(),
  /** Per market, largest absolute net first, at most 10. */
  top: z.array(twapTopRowSchema),
  otherStatuses: z.array(z.string()),
});
export type TwapFlowBlock = z.infer<typeof twapFlowBlockSchema>;

/* ------------------------------------------------------------------ */
/* Revenue                                                             */
/* ------------------------------------------------------------------ */

const revenueDaySchema = z.object({
  /** UTC date, `2026-12-05`. */
  day: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
  fees: z.number(),
  perp: nullableNumber,
  spot: nullableNumber,
  /** Null for the days sampled before the HIP-3 part was kept: never 0. */
  hip3: nullableNumber,
  /** `exact`: sampled within 10 minutes of 00:00 UTC. `nearest`: the closest sample within 90 minutes. */
  quality: z.enum(["exact", "nearest"]),
});
export type RevenueDay = z.infer<typeof revenueDaySchema>;

/** Fees paid on Hyperliquid: one rolling figure and 30 daily points. These are fees paid, not revenue to the protocol or to holders. */
export const revenueBlockSchema = z.object({
  /** Total fees of the last 24 hours (a rolling window). */
  fees24hUsd: z.number(),
  perpUsd: nullableNumber,
  spotUsd: nullableNumber,
  hip3Usd: nullableNumber,
  /** Always null: what `perpUsd` contains is not confirmed. */
  nativePerpUsd: z.null(),
  /** Mean of the last 7 daily points over the mean of the 7 before, minus 1 (a fraction). */
  vsPrev7d: nullableNumber,
  /** The last 30 UTC days that have a sample, oldest first. */
  daily: z.array(revenueDaySchema),
  coverage: z.object({ from: z.string(), to: z.string(), days: count, missing: z.array(z.string()) }),
  /** The window of each kind of figure, so the screen can say it. */
  definition: z.object({ current: z.literal("rolling-24h"), daily: z.literal("utc-day") }),
});
export type RevenueBlock = z.infer<typeof revenueBlockSchema>;

/* ------------------------------------------------------------------ */
/* The blocks of GET /perps/overview                                   */
/* ------------------------------------------------------------------ */

const ribbonFigureSchema = z.object({
  total: nullableNumber,
  native: nullableNumber,
  hip3: nullableNumber,
  /** Native and HIP-3 parts of the total, as fractions. Null without both sources. */
  shares: z.object({ native: nullableNumber, hip3: nullableNumber }),
  /** Change since 24 h ago, a fraction, from our own hourly series. Null for the first 24 hours of the series. */
  vsYesterday: nullableNumber,
  vsYesterdayAt: nullableCount,
});

const liquidationSideSchema = z.object({
  volumeUsd: z.number(),
  count,
  /** This side's part of the volume of both sides. Null when both are 0. */
  share: nullableNumber,
});

/** O1: the ribbon. */
export const ribbonSchema = z.object({
  volumeUsd: ribbonFigureSchema,
  oiUsd: ribbonFigureSchema,
  markets: z.object({
    total: nullableCount,
    native: nullableCount,
    hip3: nullableCount,
    shares: z.object({ native: nullableNumber, hip3: nullableNumber }),
  }),
  skipped: z.object({ volume: count, oi: count }),
  liquidations: z.nullable(z.object({ long: liquidationSideSchema, short: liquidationSideSchema })),
  twap: z.nullable(twapCellSchema),
});
export type Ribbon = z.infer<typeof ribbonSchema>;

/** O2: price moves over 24 hours. */
export const movesSchema = z.object({
  /** A market needs this much 24 h volume (dollars) to enter. */
  floorUsd: z.number(),
  skipped: count,
  up: count,
  down: count,
  flat: count,
  all: groupStatsSchema,
  native: z.nullable(groupStatsSchema),
  hip3: z.nullable(groupStatsSchema),
  gainers: z.array(marketRowSchema),
  losers: z.array(marketRowSchema),
});
export type Moves = z.infer<typeof movesSchema>;

/** O3: funding. */
export const fundingBlockSchema = z.object({
  /** The highest and lowest lists need this much open interest (dollars). */
  floorUsd: z.number(),
  skipped: count,
  /** Funding above zero: longs pay shorts. */
  longsPay: count,
  shortsPay: count,
  atZero: count,
  /** Annual funding in percent, weighted by open interest in dollars. */
  all: groupStatsSchema,
  native: z.nullable(groupStatsSchema),
  hip3: z.nullable(groupStatsSchema),
  eligible: count,
  highest: z.array(marketRowSchema),
  lowest: z.array(marketRowSchema),
  /** The next full UTC hour: funding is paid every hour. */
  nextPaymentAt: count,
});
export type FundingBlock = z.infer<typeof fundingBlockSchema>;

const rankedListSchema = z.object({
  rows: z.array(marketRowSchema),
  /** The listed markets' part of the whole figure. */
  share: nullableNumber,
  /** How many of the listed markets are HIP-3. */
  hip3Count: count,
});

/** O4: the largest markets, by volume and by open interest. */
export const largestSchema = z.object({ byVolume: rankedListSchema, byOi: rankedListSchema });
export type Largest = z.infer<typeof largestSchema>;

/** O5: by category. */
export const categoriesBlockSchema = z.object({
  floorUsd: z.number(),
  /** Largest volume first. */
  list: z.array(categorySummarySchema),
  /** HIP-3 markets Hyperliquid lists no category for: they are in `other`. */
  unclassified: count,
  totalVolumeUsd: nullableNumber,
  /** Everything but `crypto`. */
  outsideCrypto: z.object({
    volumeUsd: nullableNumber,
    share: nullableNumber,
    largest: z.nullable(z.object({ key: z.string(), volumeUsd: z.number() })),
  }),
});
export type CategoriesBlock = z.infer<typeof categoriesBlockSchema>;

const dexTotalSchema = z.object({ volumeUsd: nullableNumber, oiUsd: nullableNumber, markets: nullableCount });

/** O6: by DEX. */
export const dexBlockSchema = z.object({
  /** Native first, then the HIP-3 DEX that have a tradable market, largest volume first. */
  byDex: z.array(dexSummarySchema),
  hip3: dexTotalSchema,
  all: dexTotalSchema,
  activeDexes: nullableCount,
  haltedDexes: z.nullable(z.array(z.string())),
  haltedMarkets: nullableCount,
  atCap: z.nullable(atCapSummarySchema),
});
export type DexBlock = z.infer<typeof dexBlockSchema>;

const liquidationBucketSchema = z.object({
  /** Start of the bucket, epoch ms. */
  t: count,
  longUsd: z.number(),
  shortUsd: z.number(),
  longCount: count,
  shortCount: count,
});
export type LiquidationBucket = z.infer<typeof liquidationBucketSchema>;

/** O8: liquidations over the last 24 hours, from our database. */
export const liquidationsSchema = z.object({
  windowHours: z.literal(24),
  /** Time of the latest liquidation recorded on any market, epoch ms. Absent from an API older than the feed rule. */
  lastEventAt: z.optional(count),
  long: liquidationSideSchema,
  short: liquidationSideSchema,
  /** (long + short volume) / (long + short count). Null when there is none. */
  avgSizeUsd: nullableNumber,
  maxUsd: nullableNumber,
  topCoin: z.nullable(z.object({ coin: z.string(), volumeUsd: z.number() })),
  /** Events with no side: in neither long nor short, nor in the average. */
  unsided: z.object({ count, volumeUsd: z.number() }),
  bucketMinutes: count,
  /** The 24 h histogram, oldest first, empty buckets kept with zeros. Null when it cannot be read. */
  buckets: z.nullable(z.array(liquidationBucketSchema)),
});
export type Liquidations = z.infer<typeof liquidationsSchema>;

/**
 * The answer of `GET /perps/overview`. Each block is parsed on its own (see
 * `OVERVIEW_BLOCK_SCHEMAS`), so a block that drifts shows its panel in error
 * and never takes the page down.
 */
export interface PerpsOverview {
  /** When the backend built this answer. */
  updatedAt: number;
  /** Id of the market snapshot the market blocks come from: the same as the `seq` of `/perps/markets`. */
  seq: number | null;
  ribbon: Block<Ribbon>;
  moves: Block<Moves>;
  funding: Block<FundingBlock>;
  largest: Block<Largest>;
  categories: Block<CategoriesBlock>;
  dexes: Block<DexBlock>;
  orderCost: Block<OrderCostBlock>;
  liquidations: Block<Liquidations>;
  twapFlow: Block<TwapFlowBlock>;
  revenue: Block<RevenueBlock>;
}

/** The schema of each block of the overview, by name. */
export const OVERVIEW_BLOCK_SCHEMAS = {
  ribbon: blockSchema(ribbonSchema),
  moves: blockSchema(movesSchema),
  funding: blockSchema(fundingBlockSchema),
  largest: blockSchema(largestSchema),
  categories: blockSchema(categoriesBlockSchema),
  dexes: blockSchema(dexBlockSchema),
  orderCost: blockSchema(orderCostBlockSchema),
  liquidations: blockSchema(liquidationsSchema),
  twapFlow: blockSchema(twapFlowBlockSchema),
  revenue: blockSchema(revenueBlockSchema),
} as const;

/** The envelope fields of the overview, outside its blocks. */
export const overviewEnvelopeSchema = z.object({ updatedAt: count, seq: nullableCount });

/* ------------------------------------------------------------------ */
/* GET /perps/markets and GET /perps/series                            */
/* ------------------------------------------------------------------ */

/** The answer of `GET /perps/markets`: every tradable market, natives first, then HIP-3. */
export const marketsResponseSchema = z.object({
  updatedAt: count,
  seq: count,
  /** When the oldest input was read upstream. */
  readAt: nullableCount,
  capsReadAt: nullableCount,
  categoriesReadAt: nullableCount,
  status: z.enum(["ok", "stale", "partial"]),
  reasons: z.array(z.string()),
  rows: z.array(marketRowSchema),
});
export type MarketsResponse = z.infer<typeof marketsResponseSchema>;

/** Hourly step of every line of the series. */
export const SERIES_STEP_MS = 3_600_000;

const priceSeriesSchema = z.object({
  /** Start of the first hour of the line, epoch ms. */
  t0: count,
  readAt: count,
  /** The opening price of the first candle, what `chg7d` is measured from. */
  open: z.number(),
  /** Closing price of each hourly candle; a gap is `null`. The hour in progress is not in it. */
  c: z.array(nullableNumber),
  /**
   * Estimated dollar volume of each hour (base volume x closing price), in THOUSANDS of dollars, aligned with `c`.
   * Absent from an older back or an older copy.
   */
  vUsdK: z.optional(z.array(nullableNumber)),
});
export type PriceSeries = z.infer<typeof priceSeriesSchema>;

const fundingSeriesSchema = z.object({
  t0: count,
  readAt: count,
  /** Hourly funding rate paid at the start of each hour, a fraction; a gap is `null`. */
  f: z.array(nullableNumber),
});
export type FundingSeries = z.infer<typeof fundingSeriesSchema>;

/** The answer of `GET /perps/series`: the last 7 days of hourly lines, by market id. */
export const perpsSeriesSchema = z.object({
  readAt: z.object({ price: nullableCount, funding: nullableCount }),
  step: z.literal(SERIES_STEP_MS),
  price: z.record(z.string(), priceSeriesSchema),
  funding: z.record(z.string(), fundingSeriesSchema),
});
export type PerpsSeries = z.infer<typeof perpsSeriesSchema>;

/** Filters of `GET /perps/markets`. */
export interface PerpsMarketsParams {
  dex?: readonly string[];
  category?: string;
}
