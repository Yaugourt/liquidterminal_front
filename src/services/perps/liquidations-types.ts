import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "./types";

/**
 * Contract of `GET /perps/liquidations`: the front's own copy of the backend schema
 * (`src/contracts/perps/liquidations.ts` in the API repo), in the same units as the other perps routes:
 * dollars for money, fractions for shares, epoch milliseconds for times, `null` for a figure that cannot be
 * known (never 0; a true zero stays 0). `scripts/check-perps-contract.mjs` parses a recorded answer with it.
 *
 * An event is one wallet liquidated in one transaction. An event with no side (`noSide`: spot backstop
 * liquidations) is in the totals and in `noSide`, never in `long` or `short`. A row dated in the future is
 * in no figure: `quality.futureRows` counts what was left out. A market is HIP-3 when its id has a DEX
 * prefix (`xyz:SOXL`), native otherwise.
 */

const nullableNumber = z.nullable(z.number());
const count = z.int();

export const liquidationsPeriodSchema = z.enum(["1h", "24h", "7d", "30d"]);
export type LiquidationsPeriod = z.infer<typeof liquidationsPeriodSchema>;

export const liquidationsScopeSchema = z.enum(["all", "native", "hip3"]);
export type LiquidationsScope = z.infer<typeof liquidationsScopeSchema>;

/** The long side or the short side of the events that have one. */
const sidedSchema = z.object({
  volumeUsd: z.number(),
  count,
  /** This side's part of the volume of both sides, a fraction. Null when both are 0. */
  share: nullableNumber,
  /** volume / count of this side. Null with no event on this side. */
  avgSizeUsd: nullableNumber,
});

/** The headline of the window. */
export const liquidationTotalsSchema = z.object({
  events: count,
  volumeUsd: z.number(),
  /** volumeUsd / events, the events with no side included. Null with no event. */
  avgSizeUsd: nullableNumber,
  /** The largest single event. Null with no event. */
  largestUsd: nullableNumber,
  /** Markets with at least one event. */
  markets: count,
});
export type LiquidationTotals = z.infer<typeof liquidationTotalsSchema>;

/** Long and short, and the events that have neither, apart. */
export const liquidationSidesSchema = z.object({
  /** Longs liquidated: a forced sale. */
  long: sidedSchema,
  /** Shorts liquidated: a forced purchase. */
  short: sidedSchema,
  noSide: z.object({ volumeUsd: z.number(), count }),
});
export type LiquidationSides = z.infer<typeof liquidationSidesSchema>;

/** One market of the window. */
export const liquidationMarketRowSchema = z.object({
  /** The market's id as the liquidation table writes it: `BTC`, `xyz:SOXL`. */
  market: z.string(),
  /** The HIP-3 DEX; null for a native market. */
  dex: z.nullable(z.string()),
  events: count,
  volumeUsd: z.number(),
  longUsd: z.number(),
  shortUsd: z.number(),
  noSideUsd: z.number(),
  longCount: count,
  shortCount: count,
  noSideCount: count,
  largestUsd: z.number(),
  /** volumeUsd / the volume of the scope, a fraction. Null when the scope has none. */
  share: nullableNumber,
  /** volumeUsd / the market's open interest now, a fraction. Null without an open interest. */
  liqToOi: nullableNumber,
});
export type LiquidationMarketRow = z.infer<typeof liquidationMarketRowSchema>;

/** Every market with at least one event, largest volume first. */
export const liquidationByMarketSchema = z.object({ rows: z.array(liquidationMarketRowSchema) });
export type LiquidationByMarket = z.infer<typeof liquidationByMarketSchema>;

/** One size class: `fromUsd` included, `toUsd` excluded (null for the open top class). */
export const liquidationClassRowSchema = z.object({
  fromUsd: z.number(),
  toUsd: nullableNumber,
  events: count,
  volumeUsd: z.number(),
  /** The largest event of the class. Null when the class is empty. */
  largestUsd: nullableNumber,
  /** The class's part of the events and of the volume. Null when the scope has none. */
  shareOfEvents: nullableNumber,
  shareOfVolume: nullableNumber,
});
export type LiquidationClassRow = z.infer<typeof liquidationClassRowSchema>;

/** Events by size over the whole window. */
export const liquidationClassesSchema = z.object({
  /** The thresholds between two classes, ascending: the classes are [0, b0), [b0, b1) ... [bn, infinity). */
  boundsUsd: z.array(z.number()),
  rows: z.array(liquidationClassRowSchema),
});
export type LiquidationClasses = z.infer<typeof liquidationClassesSchema>;

/** One of the largest events. */
export const liquidationTopRowSchema = z.object({
  timeMs: count,
  market: z.string(),
  /** Null for an event with no side. */
  side: z.nullable(z.enum(["Long", "Short"])),
  notionalUsd: z.number(),
  fillPx: nullableNumber,
  markPx: nullableNumber,
  method: z.nullable(z.string()),
  /** The wallet liquidated, a full address: the screen shortens it. */
  user: z.string(),
});
export type LiquidationTopRow = z.infer<typeof liquidationTopRowSchema>;

/** The largest events of the window, largest first. */
export const liquidationTopSchema = z.object({ limit: count, rows: z.array(liquidationTopRowSchema) });
export type LiquidationTop = z.infer<typeof liquidationTopSchema>;

/** One calendar minute that liquidated at least the floor. */
export const liquidationCascadeRowSchema = z.object({
  /** Start of the UTC minute, epoch ms. */
  startMs: count,
  endMs: count,
  volumeUsd: z.number(),
  count,
  longUsd: z.number(),
  shortUsd: z.number(),
  /** The market that liquidated most in that minute. */
  topMarket: z.nullable(z.object({ market: z.string(), volumeUsd: z.number() })),
});
export type LiquidationCascadeRow = z.infer<typeof liquidationCascadeRowSchema>;

/** The busiest calendar minutes of the window, largest first (fixed minutes of the stored events, not a sliding window). */
export const liquidationCascadesSchema = z.object({
  /** A minute needs at least this much liquidated to be listed. */
  floorUsd: z.number(),
  limit: count,
  rows: z.array(liquidationCascadeRowSchema),
});
export type LiquidationCascades = z.infer<typeof liquidationCascadesSchema>;

/** One bucket of the timeline; empty buckets are kept with zeros. */
export const liquidationTimelineBucketSchema = z.object({
  /** Start of the bucket, epoch ms. */
  t: count,
  longUsd: z.number(),
  shortUsd: z.number(),
  noSideUsd: z.number(),
  longCount: count,
  shortCount: count,
  noSideCount: count,
});
export type LiquidationTimelineBucket = z.infer<typeof liquidationTimelineBucketSchema>;

/** The timeline: buckets aligned on the step; the first may start before `fromMs`, the last is still running at `toMs`. */
export const liquidationChartSchema = z.object({
  stepMinutes: count,
  fromMs: count,
  toMs: count,
  buckets: z.array(liquidationTimelineBucketSchema),
});
export type LiquidationChart = z.infer<typeof liquidationChartSchema>;

/** What the figures leave out, and how fresh the table is. */
export const liquidationQualitySchema = z.object({
  /** Rows dated after the moment the window ends: in no figure above. */
  futureRows: z.object({ count, volumeUsd: z.number() }),
  /** Time of the latest event the table holds. Null for an empty table. */
  lastEventAt: z.nullable(count),
  /** Seconds between `lastEventAt` and the end of the window. Null for an empty table. */
  ingestLagS: nullableNumber,
});
export type LiquidationQuality = z.infer<typeof liquidationQualitySchema>;

/** The schema of each block of the answer, by name. */
export const LIQUIDATIONS_BLOCK_SCHEMAS = {
  totals: blockSchema(liquidationTotalsSchema),
  sides: blockSchema(liquidationSidesSchema),
  byMarket: blockSchema(liquidationByMarketSchema),
  classes: blockSchema(liquidationClassesSchema),
  top: blockSchema(liquidationTopSchema),
  cascades: blockSchema(liquidationCascadesSchema),
  chart: blockSchema(liquidationChartSchema),
  quality: blockSchema(liquidationQualitySchema),
} as const;

/** The envelope of the answer, outside its blocks. */
export const liquidationsEnvelopeSchema = z.object({
  /** When the backend built this answer. */
  updatedAt: count,
  period: liquidationsPeriodSchema,
  scope: liquidationsScopeSchema,
  /** The window the figures cover: from `fromMs` to the moment the copy was computed. */
  window: z.object({ fromMs: count, toMs: count }),
});

/**
 * The answer of `GET /perps/liquidations`. Each block is parsed on its own (see `parseLiquidations`), so a
 * block that drifts shows its panel in error and never takes the page down.
 */
export interface PerpsLiquidations {
  updatedAt: number;
  period: LiquidationsPeriod;
  scope: LiquidationsScope;
  window: { fromMs: number; toMs: number };
  totals: Block<LiquidationTotals>;
  sides: Block<LiquidationSides>;
  byMarket: Block<LiquidationByMarket>;
  classes: Block<LiquidationClasses>;
  top: Block<LiquidationTop>;
  cascades: Block<LiquidationCascades>;
  chart: Block<LiquidationChart>;
  quality: Block<LiquidationQuality>;
}

/** What `GET /perps/liquidations` is asked for. */
export interface PerpsLiquidationsParams {
  period: LiquidationsPeriod;
  scope: LiquidationsScope;
}
