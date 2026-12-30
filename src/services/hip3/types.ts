import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of `GET /hip3/overview` and `GET /hip3/history`: the front's own copy of the backend schemas
 * (`src/contracts/hip3/*.ts` in the API repo). `scripts/check-hip3-contract.mjs` parses the recorded answers with it.
 *
 * Units: dollars for volume, open interest and fees; shares and `last7VsPrev7` are fractions (0.194 = 19.4 %);
 * gaps in basis points; HYPE amounts for the auction; times epoch milliseconds, days `YYYY-MM-DD` in UTC.
 * A figure that cannot be known is `null`, never 0; a true 0 (a halted DEX has no volume) stays 0.
 * Every block is `{ status, readAt, source, reasons, data }` as in the Perpetuals Overview.
 */

export type { Block };

const nullableNumber = z.nullable(z.number());
const count = z.int();
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));

/* ------------------------------------------------------------------ */
/* Digest parts: the ribbon, the DEX rows                              */
/* ------------------------------------------------------------------ */

const feesSchema = z.object({
  usd: nullableNumber,
  trades: nullableNumber,
  markets: count,
  providerVolumeUsd: nullableNumber,
  rateBp: nullableNumber,
});
export type Hip3Fees = z.infer<typeof feesSchema>;

const collateralSchema = z.object({ tokenId: count, symbol: z.nullable(z.string()) });
export type Hip3Collateral = z.infer<typeof collateralSchema>;

const marketCountsSchema = z.object({ listed: count, live: count, halted: count });

/** `glance`: the ribbon. The HIP-3 side next to the native markets, and the data indexer's fees. */
export const glanceSchema = z.object({
  dexes: z.object({ active: count, halted: count }),
  markets: marketCountsSchema,
  volumeUsd: nullableNumber,
  oiUsd: nullableNumber,
  native: z.object({ volumeUsd: nullableNumber, oiUsd: nullableNumber, marketsLive: z.nullable(count) }),
  volumeShare: nullableNumber,
  oiShare: nullableNumber,
  fees: feesSchema,
});
export type Hip3Glance = z.infer<typeof glanceSchema>;

/** One row of `byDex`: the digest of a DEX, with its daily volume over the complete days of the history (`spark`). */
export const byDexRowSchema = z.object({
  dex: z.string(),
  fullName: z.nullable(z.string()),
  status: z.enum(["active", "halted"]),
  collateral: z.nullable(collateralSchema),
  markets: marketCountsSchema,
  volumeUsd: nullableNumber,
  oiUsd: nullableNumber,
  volumeShare: nullableNumber,
  oiShare: nullableNumber,
  volumeRank: z.nullable(count),
  oiRank: z.nullable(count),
  fees: feesSchema,
  growth: z.nullable(z.object({ growth: count, standard: count, unknown: count, share: nullableNumber, basis: z.enum(["live", "listed"]) })),
  feeScale: z.nullable(z.object({ min: nullableNumber, max: nullableNumber, atOne: count })),
  spark: z.nullable(z.array(nullableNumber)),
});
export type Hip3ByDexRow = z.infer<typeof byDexRowSchema>;

export const byDexSchema = z.object({ rows: z.array(byDexRowSchema) });
export type Hip3ByDex = z.infer<typeof byDexSchema>;

/* ------------------------------------------------------------------ */
/* Oracle gap                                                          */
/* ------------------------------------------------------------------ */

/** The weighted gap: the average and the median, which one leads (`head`), and the market that moves the average most. */
const weightedStatsSchema = z.object({
  n: count,
  avg: nullableNumber,
  med: nullableNumber,
  flip: z.boolean(),
  influencer: z.nullable(z.object({ id: z.string(), without: z.number() })),
  head: nullableNumber,
  headKind: z.nullable(z.enum(["avg", "med"])),
});
export type Hip3WeightedStats = z.infer<typeof weightedStatsSchema>;

const gapStatsShape = {
  markets: count,
  compared: count,
  staleRows: count,
  medianBp: nullableNumber,
  weighted: weightedStatsSchema,
  widest: z.nullable(z.object({ market: z.string(), gapBp: z.number(), oiUsd: nullableNumber })),
  over: z.object({ count, oiUsd: z.number() }),
  largestOi: z.nullable(z.object({ market: z.string(), share: z.number() })),
};
const gapStatsSchema = z.object(gapStatsShape);
export type Hip3GapStats = z.infer<typeof gapStatsSchema>;

export const oracleGapSchema = z.object({
  /** A market is counted "over" when its absolute gap is above this, in basis points. */
  thresholdBp: z.number(),
  all: gapStatsSchema,
  dexes: z.array(z.object({ ...gapStatsShape, dex: z.string() })),
});
export type Hip3OracleGap = z.infer<typeof oracleGapSchema>;

/* ------------------------------------------------------------------ */
/* Halted DEXs                                                         */
/* ------------------------------------------------------------------ */

export const haltedRowSchema = z.object({
  dex: z.string(),
  fullName: z.nullable(z.string()),
  collateral: z.nullable(collateralSchema),
  marketsListed: count,
  volumeUsd: nullableNumber,
  oiUsd: nullableNumber,
  /** When the DEX was created (its first registration that carries a schema); null when unknown. */
  createdAt: z.nullable(count),
  /** The minute the events journal first saw it halted; null when the journal does not say (never a guessed date). */
  haltedSince: z.nullable(count),
  haltedSinceReason: z.nullable(z.string()),
});
export type Hip3HaltedRow = z.infer<typeof haltedRowSchema>;

export const haltedSchema = z.object({ rows: z.array(haltedRowSchema) });
export type Hip3Halted = z.infer<typeof haltedSchema>;

/* ------------------------------------------------------------------ */
/* Deploy auction                                                      */
/* ------------------------------------------------------------------ */

export const auctionStatusSchema = z.enum(["open", "closed", "expired", "ended_unknown"]);
export type Hip3AuctionStatus = z.infer<typeof auctionStatusSchema>;

/** The deploy auction in progress (the `current` block of `GET /hip3/auctions`). */
export const auctionSchema = z.object({
  slot: z.object({ startsAt: count, endsAt: count, durationS: count, startGasHype: z.number(), floorHype: z.number() }),
  status: auctionStatusSchema,
  priceAtReadHype: nullableNumber,
  hlCurrentGasHype: nullableNumber,
  formulaGapHype: nullableNumber,
  endGasHype: nullableNumber,
  timeLeftAtReadS: count,
  cleared: z.nullable(z.object({ priceHype: z.number(), takenAfterS: z.nullable(count), takenAfterEstimated: z.literal(true) })),
  next: z.object({ startsAt: count, startIfTakenAtReadHype: nullableNumber, startIfExpiredHype: z.number(), startHype: nullableNumber }),
  lastCleared: z.nullable(z.object({ priceHype: z.number(), endedAt: count })),
});
export type Hip3Auction = z.infer<typeof auctionSchema>;

/* ------------------------------------------------------------------ */
/* Registrations                                                       */
/* ------------------------------------------------------------------ */

export const registrationLatestSchema = z.object({
  time: count,
  user: z.string(),
  market: z.string(),
  dex: z.nullable(z.string()),
  hash: z.string(),
});
export type Hip3RegistrationLatest = z.infer<typeof registrationLatestSchema>;

export const registrationsSchema = z.object({
  latest: z.array(registrationLatestSchema),
  counts: z.object({ registered30d: count, failed30d: count, registered: count, failed: count, firstAt: z.nullable(count) }),
});
export type Hip3Registrations = z.infer<typeof registrationsSchema>;

/* ------------------------------------------------------------------ */
/* History                                                             */
/* ------------------------------------------------------------------ */

/** The windows of `GET /hip3/history?range=`. */
export const HIP3_HISTORY_RANGES = ["7d", "30d", "90d", "all"] as const;
export type Hip3HistoryRange = (typeof HIP3_HISTORY_RANGES)[number];
const rangeSchema = z.enum(HIP3_HISTORY_RANGES);

const historyFiguresSchema = z.object({
  volume: z.object({
    totalUsd: nullableNumber,
    dailyMeanUsd: nullableNumber,
    daysInRange: count,
    daysPresent: count,
    lastDay: z.nullable(z.object({ day, volumeUsd: z.number() })),
    peakDay: z.nullable(z.object({ day, volumeUsd: z.number() })),
    last7VsPrev7: nullableNumber,
    lastTradedDay: z.nullable(day),
    daysWithVolume: count,
  }),
  openInterest: z.object({
    lastDay: z.nullable(z.object({ day, oiUsd: z.number() })),
    peakDay: z.nullable(z.object({ day, oiUsd: z.number() })),
  }),
});
export type Hip3HistoryFigures = z.infer<typeof historyFiguresSchema>;

const historySeriesShape = {
  volumeUsd: z.array(nullableNumber),
  oiUsd: z.array(nullableNumber),
  markets: z.array(z.nullable(count)),
  coverage: z.object({ firstDay: z.nullable(day), lastDay: z.nullable(day), present: count, missing: count }),
  figures: historyFiguresSchema,
  reason: z.nullable(z.string()),
};
const historySeriesSchema = z.object(historySeriesShape);
export type Hip3HistorySeries = z.infer<typeof historySeriesSchema>;

export const historyDexSeriesSchema = z.object({
  ...historySeriesShape,
  dex: z.string(),
  status: z.nullable(z.enum(["active", "halted"])),
  marketsLive: z.nullable(count),
});
export type Hip3HistoryDexSeries = z.infer<typeof historyDexSeriesSchema>;

/**
 * The daily history of every DEX: one value per day, oldest first, the LAST day being the day in progress (left out of
 * the totals and figures). A day before the table began is `null` and is not counted missing; a series with no row
 * is empty and carries `reason`.
 */
export const historyDataSchema = z.object({
  range: rangeSchema,
  definition: z.object({ day: z.literal("utc"), standingHour: z.literal(23), volume: z.literal("rolling-24h-at-day-end"), openInterest: z.literal("at-day-end") }),
  days: z.array(day),
  incomplete: z.nullable(z.object({ day, asOfMs: z.nullable(count) })),
  coverage: z.object({ tableFirstDay: z.nullable(day), missingDays: count }),
  total: historySeriesSchema,
  dexes: z.array(historyDexSeriesSchema),
});
export type Hip3HistoryData = z.infer<typeof historyDataSchema>;

/* ------------------------------------------------------------------ */
/* Answers                                                             */
/* ------------------------------------------------------------------ */

/** The names of the blocks of `GET /hip3/overview`, with their schema: the contract check walks it. */
export const HIP3_OVERVIEW_BLOCK_SCHEMAS = {
  glance: blockSchema(glanceSchema),
  byDex: blockSchema(byDexSchema),
  history: blockSchema(historyDataSchema),
  oracleGap: blockSchema(oracleGapSchema),
  auction: blockSchema(auctionSchema),
  halted: blockSchema(haltedSchema),
  registrations: blockSchema(registrationsSchema),
} as const;

/** What `parseHip3Overview` hands the page. */
export interface Hip3Overview {
  updatedAt: number;
  seq: number | null;
  /** When Hyperliquid's native and HIP-3 contexts were read: the two readings a share is made of. */
  inputs: { nativeAt: number | null; hip3At: number | null };
  glance: Block<Hip3Glance>;
  byDex: Block<Hip3ByDex>;
  history: Block<Hip3HistoryData>;
  oracleGap: Block<Hip3OracleGap>;
  auction: Block<Hip3Auction>;
  halted: Block<Hip3Halted>;
  registrations: Block<Hip3Registrations>;
}

/** The part of the overview that must be right for the answer to be read at all. */
export const hip3OverviewEnvelopeSchema = z.object({
  updatedAt: count,
  seq: z.nullable(count),
  inputs: z.object({ nativeAt: z.nullable(count), hip3At: z.nullable(count) }),
});

/** What `parseHip3History` hands the page: `GET /hip3/history?range=`. */
export interface Hip3History {
  updatedAt: number;
  range: Hip3HistoryRange;
  history: Block<Hip3HistoryData>;
}

export const HIP3_HISTORY_BLOCK_SCHEMA = blockSchema(historyDataSchema);

export const hip3HistoryEnvelopeSchema = z.object({ updatedAt: count, range: rangeSchema });

/**
 * The attempts to register a market by UTC month, a month with none included as 0: the block of `GET /hip3/dexs` and of
 * `GET /hip3/auctions` (`registrationsByMonth`), whatever the window asked. The first month starts at `firstAt` and the
 * last one ends at the block's `readAt`: neither is a whole month.
 */
export const registrationsByMonthSchema = z.object({
  /** `YYYY-MM`, oldest first; the arrays below are aligned on it. */
  months: z.array(z.string().check(z.regex(/^\d{4}-\d{2}$/))),
  registered: z.array(count),
  failed: z.array(count),
  /** The registered markets of each month by DEX. `dex: null`: the market's name does not carry its DEX. */
  byDex: z.array(z.object({ dex: z.nullable(z.string()), registered: z.array(count) })),
  /** The oldest attempt kept, epoch ms; null with no attempt. */
  firstAt: z.nullable(count),
});
export type Hip3RegistrationsByMonth = z.infer<typeof registrationsByMonthSchema>;
