import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of `GET /traders/overview`: the front's own copy of the backend schemas (`src/contracts/traders/*.ts` in the
 * API repo). `scripts/check-traders-contract.mjs` parses the recorded answers with it.
 *
 * Three ways of counting people, never mixed in one figure:
 * - addresses that traded (the data source's rankings and 24 h count: every address with a fill in the window);
 * - accounts listed by Hyperliquid (rows of its public ranking file: a floor, not the number of traders);
 * - the positioning cohort (up to 80 addresses picked from the 24 h lists: "Top traders", never the market).
 *
 * Dollars are USD numbers, shares are fractions (0.427 = 42.7 %), times are epoch milliseconds, `changePct` is a percent
 * (-7.7 = -7.7 %). A figure that cannot be known is `null`, never 0.
 */

export type { Block };

const int = z.int();
const nullableNumber = z.nullable(z.number());
const nullableInt = z.nullable(int);

export const tradersAsOfSchema = z.object({ fileAt: z.nullable(int), ranking7dAt: z.nullable(int) });
export type TradersAsOf = z.infer<typeof tradersAsOfSchema>;

const rankedCountSchema = z.object({ count: int, rankedAt: z.nullable(int) });

export const tradersGlanceSchema = z.object({
  traded24h: z.nullable(z.object({ count: int, changePct: nullableNumber, readAt: int })),
  traded7d: z.nullable(rankedCountSchema),
  traded30d: z.nullable(rankedCountSchema),
  tradedAll: z.nullable(rankedCountSchema),
  listed: z.nullable(z.object({ accounts: int, tradedWeek: int, readAt: int })),
  listedValue: z.nullable(z.object({ median: z.number(), mean: z.number(), atZero: int })),
});
export type TradersGlance = z.infer<typeof tradersGlanceSchema>;

export const tradersActiveSeriesSchema = z.object({
  points: z.array(z.object({ time: int, value: z.number() })),
  hourInProgress: int,
});
export type TradersActiveSeries = z.infer<typeof tradersActiveSeriesSchema>;

export const FILE_WINDOWS = ["day", "week", "month", "allTime"] as const;
export type FileWindow = (typeof FILE_WINDOWS)[number];

export const winnersWindowSchema = z.object({
  window: z.enum(FILE_WINDOWS),
  traded: int,
  inGain: int,
  inLoss: int,
  atZero: int,
  gains: z.number(),
  losses: z.number(),
  net: z.number(),
  noVolume: z.object({ accounts: int, net: z.number() }),
});
export type WinnersWindow = z.infer<typeof winnersWindowSchema>;
export const tradersWinnersSchema = z.object({ listed: int, windows: z.array(winnersWindowSchema) });
export type TradersWinners = z.infer<typeof tradersWinnersSchema>;

export const SIZE_CLASS_KEYS = ["under1k", "1kTo10k", "10kTo100k", "100kTo1m", "1mTo10m", "10mPlus"] as const;
export type SizeClassKey = (typeof SIZE_CLASS_KEYS)[number];

/**
 * Accounts of the ranking file with no volume in any of its windows, all time included. The file does not say who they
 * are. Every field that carries this is absent from the answer of an older back: the panels then say nothing of it.
 */
export const neverTradedSchema = z.object({ accounts: int, value: z.number() });
export type NeverTraded = z.infer<typeof neverTradedSchema>;

export const sizeClassSchema = z.object({
  key: z.enum(SIZE_CLASS_KEYS),
  min: z.number(),
  max: nullableNumber,
  accounts: int,
  value: z.number(),
  tradedWeek: int,
  atZero: int,
  neverTraded: z.optional(neverTradedSchema),
});
export type SizeClass = z.infer<typeof sizeClassSchema>;
export const tradersAccountSizeSchema = z.object({ listed: int, valueListed: z.number(), classes: z.array(sizeClassSchema) });
export type TradersAccountSize = z.infer<typeof tradersAccountSizeSchema>;

export const concentrationRowSchema = z.object({ top: int, volumeShare: nullableNumber, gainsShare: nullableNumber, lossesShare: nullableNumber });
export type ConcentrationRow = z.infer<typeof concentrationRowSchema>;
export const tradersConcentrationSchema = z.object({ window: z.enum(FILE_WINDOWS), traded: int, inGain: int, gains: z.number(), rows: z.array(concentrationRowSchema) });
export type TradersConcentration = z.infer<typeof tradersConcentrationSchema>;

/** The marks of an address from the data only: in our vault list (null when the list is not read), and the name its holder set in Hyperliquid's ranking file. */
const addressMarks = { vault: z.nullable(z.boolean()), name: z.nullable(z.string()) };

export const top5RowSchema = z.object({
  ...addressMarks,
  rank: int,
  address: z.string(),
  net: z.number(),
  volume: z.number(),
  /** Executions in the window. */
  fills: int,
  /** Closed round trips in the window: not a count of trades. */
  roundTrips: int,
  realized: z.number(),
  fees: z.number(),
});
export type Top5Row = z.infer<typeof top5RowSchema>;
export const tradersTop5Schema = z.object({ rankedAt: z.nullable(int), rows: z.array(top5RowSchema) });
export type TradersTop5 = z.infer<typeof tradersTop5Schema>;

export const tradersLiquidatedSchema = z.object({
  hours: int,
  events: int,
  longs: int,
  shorts: int,
  notional: z.number(),
  largest: z.number(),
  wallets: int,
  walletsRepeat: int,
  /** Hours of the window our table holds no liquidation for: above 0 the counts may be short. Null: not counted. */
  emptyHours: z.optional(nullableInt),
});
export type TradersLiquidated = z.infer<typeof tradersLiquidatedSchema>;

export const positionRowSchema = z.object({ ...addressMarks, address: z.string(), coin: z.string(), side: z.enum(["long", "short"]), value: z.number() });
export type PositionRow = z.infer<typeof positionRowSchema>;
export const tradersPositionsSchema = z.object({ cohortSize: int, addressesRead: int, positionsOpen: int, rows: z.array(positionRowSchema) });
export type TradersPositions = z.infer<typeof tradersPositionsSchema>;

/** The blocks of the answer, with their schema: the parser and the contract check walk it. */
export const TRADERS_OVERVIEW_BLOCK_SCHEMAS = {
  glance: blockSchema(tradersGlanceSchema),
  activeSeries: blockSchema(tradersActiveSeriesSchema),
  winners: blockSchema(tradersWinnersSchema),
  accountSize: blockSchema(tradersAccountSizeSchema),
  concentration: blockSchema(tradersConcentrationSchema),
  top5: blockSchema(tradersTop5Schema),
  liquidated: blockSchema(tradersLiquidatedSchema),
  positions: blockSchema(tradersPositionsSchema),
} as const;

/** The part of the answer that must be right for it to be read at all. */
export const tradersOverviewEnvelopeSchema = z.object({ asOf: tradersAsOfSchema });

/** What `parseTradersOverview` hands the page. */
export interface TradersOverview {
  asOf: TradersAsOf;
  glance: Block<TradersGlance>;
  activeSeries: Block<TradersActiveSeries>;
  winners: Block<TradersWinners>;
  accountSize: Block<TradersAccountSize>;
  concentration: Block<TradersConcentration>;
  top5: Block<TradersTop5>;
  liquidated: Block<TradersLiquidated>;
  positions: Block<TradersPositions>;
}

/** The reasons a block can carry (the back's `TRADERS_REASON`). Any other code is shown as "not read" without being worded. */
export const TRADERS_REASON = {
  fileNoCopy: "TRADERS_FILE_NO_COPY",
  fileStale: "TRADERS_FILE_STALE",
  activeNotRead: "TRADERS_ACTIVE_NOT_READ",
  rankingNotRead: "TRADERS_RANKING_NOT_READ",
  rankingStale: "TRADERS_RANKING_STALE",
  seriesEmpty: "TRADERS_SERIES_EMPTY",
  liquidationsNotRead: "TRADERS_LIQUIDATIONS_NOT_READ",
  liquidationsStale: "TRADERS_LIQUIDATIONS_STALE",
  cohortNoCopy: "TRADERS_COHORT_NO_COPY",
  cohortStale: "TRADERS_COHORT_STALE",
  vaultsNoCopy: "TRADERS_VAULTS_NO_COPY",
  seriesStale: "TRADERS_SERIES_STALE",
  activeListNotRead: "TRADERS_ACTIVE_LIST_NOT_READ",
  positionsNoCopy: "TRADERS_POSITIONS_NO_COPY",
  positionsStale: "TRADERS_POSITIONS_STALE",
  ratesNoCopy: "TRADERS_RATES_NO_COPY",
  ratesStale: "TRADERS_RATES_STALE",
  feesEmpty: "TRADERS_FEES_EMPTY",
  /** Our stored samples, hourly or daily, could not be read: not the same as read with none stored (`seriesEmpty`, `feesEmpty`). */
  samplesNotRead: "TRADERS_SAMPLES_NOT_READ",
  daysStale: "TRADERS_DAYS_STALE",
  liquidatedDaysEmpty: "TRADERS_LIQUIDATED_DAYS_EMPTY",
  btcNoCopy: "TRADERS_BTC_NO_COPY",
} as const;
