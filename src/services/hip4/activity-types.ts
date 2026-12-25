import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { marketPriceSchema } from "./deployer-types";
import { asOfSchema, feeScaleSummarySchema, HIP4_CATEGORIES, marketRowShape, type Hip4AsOf } from "./types";

/**
 * Contract of the two routes of the Activity tab, `GET /hip4/activity` (what moves by the minute) and
 * `GET /hip4/activity/history` (the days and the hours of the day): the front's own copy of the backend schemas
 * (`src/contracts/hip4/activity.ts` in the API repo). `scripts/check-hip4-contract.mjs` parses the recorded answers with it.
 *
 * Two sources that are never mixed inside one figure: the data provider's series (fills, buy notional, fees, users) and
 * Hyperliquid's market state (contracts of the last 24 hours). A FILL is one user's side of a trade: a trade between two
 * users makes two. Contracts are not dollars; notional and fees are USDC; shares are fractions; times are epoch
 * milliseconds; a day and an hour are UTC and named by their first instant.
 */

const nullableNumber = z.nullable(z.number());
const time = z.int();
const count = z.int();

/** The four measures of a bucket of the series. `users` are the distinct users of the bucket: they never add up. */
const measures = { fills: z.number(), buyNotionalUsdc: z.number(), feesUsdc: z.number(), users: z.number() };
export const activityMeasuresSchema = z.object(measures);
export type Hip4ActivityMeasures = z.infer<typeof activityMeasuresSchema>;

const dayValue = z.object({ at: time, value: z.number() });
export type Hip4DayValue = z.infer<typeof dayValue>;

/** `glance`: the last complete UTC day, and the last 30 complete days around it. */
export const activityGlanceSchema = z.object({
  day: z.object({ ...measures, at: time }),
  /** The complete days the sums and the extremes are made of: 30, or fewer when the series holds fewer. */
  window: z.object({ from: time, to: time, days: count }),
  sums: z.object({ fills: z.number(), buyNotionalUsdc: z.number(), feesUsdc: z.number() }),
  peak: z.object({ fills: dayValue, buyNotionalUsdc: dayValue, feesUsdc: dayValue }),
  users: z.object({ highest: dayValue, lowest: dayValue }),
});
export type Hip4ActivityGlance = z.infer<typeof activityGlanceSchema>;

/** The open markets of one category or one deployer, by contracts of the last 24 hours. */
const whereRow = {
  marketsOpen: count,
  /** Markets with at least one contract in 24 h; null when the contexts are missing. */
  marketsTraded: z.nullable(count),
  contracts24h: nullableNumber,
  shareOfContracts: nullableNumber,
};
export const whereCategoryRowSchema = z.object({ ...whereRow, category: z.enum(HIP4_CATEGORIES) });
export type Hip4WhereCategoryRow = z.infer<typeof whereCategoryRowSchema>;
export const whereDeployerRowSchema = z.object({
  ...whereRow,
  /** The registry name, or `protocol`. Every registry entry has a row, one with no market says 0. */
  deployer: z.string(),
  inRegistry: z.boolean(),
  feeScale: z.nullable(feeScaleSummarySchema),
});
export type Hip4WhereDeployerRow = z.infer<typeof whereDeployerRowSchema>;

/** `where`: where the contracts of the last 24 hours are, the most first. */
export const activityWhereSchema = z.object({
  marketsOpen: count,
  marketsTraded: z.nullable(count),
  contracts24h: nullableNumber,
  byCategory: z.array(whereCategoryRowSchema),
  byDeployer: z.array(whereDeployerRowSchema),
});
export type Hip4ActivityWhere = z.infer<typeof activityWhereSchema>;

/** `mostTraded`: the 25 markets with the most contracts at most; a market with none is never a row. */
export const tradedMarketSchema = z.object({
  ...marketRowShape,
  price: marketPriceSchema,
  shareOfContracts: nullableNumber,
  /** The share of this market and of all those above it. */
  cumulativeShare: nullableNumber,
});
export type Hip4TradedMarket = z.infer<typeof tradedMarketSchema>;
export const activityMostTradedSchema = z.object({ rows: z.array(tradedMarketSchema) });
export type Hip4ActivityMostTraded = z.infer<typeof activityMostTradedSchema>;

/** One class of size, in contracts: `min` to `max` inclusive, `max` null for the last one. */
export const sizeClassSchema = z.object({ min: z.number(), max: nullableNumber, fills: count, contracts: z.number(), notionalUsdc: z.number() });
export type Hip4SizeClass = z.infer<typeof sizeClassSchema>;

/** An interval the live stream missed: `to` is null while it is still down. */
export const gapSchema = z.object({ from: time, to: z.nullable(time) });
export type Hip4Gap = z.infer<typeof gapSchema>;

/**
 * `sizes`: every trade line the live stream delivered over the last 24 hours at most, counted by size. A count of what
 * was received, never an estimate of the rest: `coveredMs` says how much of the 24 hours it covers.
 */
export const activitySizesSchema = z.object({
  from: time,
  to: time,
  coveredMs: count,
  gaps: z.array(gapSchema),
  fills: count,
  contracts: z.number(),
  notionalUsdc: z.number(),
  classes: z.array(sizeClassSchema),
});
export type Hip4ActivitySizes = z.infer<typeof activitySizesSchema>;

/** A day the fills step up without the buy notional following. The cause is not known. */
export const activityStepSchema = z.object({ at: time, before: activityMeasuresSchema, on: activityMeasuresSchema });
export type Hip4ActivityStep = z.infer<typeof activityStepSchema>;

/** `days`: every complete UTC day of the series, the oldest first, and the steps found in it. */
export const activityDaysSchema = z.object({
  points: z.array(z.object({ ...measures, at: time })),
  /** Days missing between the first and the last point: never drawn as 0. */
  missingDays: count,
  steps: z.array(activityStepSchema),
});
export type Hip4ActivityDays = z.infer<typeof activityDaysSchema>;
export type Hip4ActivityDay = Hip4ActivityDays["points"][number];

/** The mean of each UTC hour of the day over complete days, with the lowest and the highest day. */
export const hourOfDaySchema = z.object({ hour: z.int(), mean: activityMeasuresSchema, low: activityMeasuresSchema, high: activityMeasuresSchema });
export type Hip4HourOfDay = z.infer<typeof hourOfDaySchema>;

const hoursPeriodSchema = z.object({
  from: time,
  to: time,
  days: count,
  /** True when the period starts at the latest step, so that no mean crosses it. */
  cutAtStep: z.boolean(),
  hours: z.array(hourOfDaySchema).check(z.refine((hours) => hours.length === 24, "24 hours")),
});
export type Hip4HoursPeriod = z.infer<typeof hoursPeriodSchema>;

/** `hours`: when in the day. `month` holds 28 complete days at most, `week` 7. */
export const activityHoursSchema = z.object({ month: hoursPeriodSchema, week: hoursPeriodSchema });
export type Hip4ActivityHours = z.infer<typeof activityHoursSchema>;

/** The blocks of the two answers, with their schema: the parser and the contract check walk them. */
export const HIP4_ACTIVITY_BLOCK_SCHEMAS = {
  glance: blockSchema(activityGlanceSchema),
  where: blockSchema(activityWhereSchema),
  mostTraded: blockSchema(activityMostTradedSchema),
  sizes: blockSchema(activitySizesSchema),
} as const;
export const HIP4_ACTIVITY_HISTORY_BLOCK_SCHEMAS = {
  days: blockSchema(activityDaysSchema),
  hours: blockSchema(activityHoursSchema),
} as const;

/** The part of the first answer that must be right for it to be read at all. */
export const hip4ActivityEnvelopeSchema = z.object({ asOf: asOfSchema });

/** What `parseHip4Activity` hands the page. */
export interface Hip4Activity {
  asOf: Hip4AsOf;
  glance: Block<Hip4ActivityGlance>;
  where: Block<Hip4ActivityWhere>;
  mostTraded: Block<Hip4ActivityMostTraded>;
  sizes: Block<Hip4ActivitySizes>;
}

/** What `parseHip4ActivityHistory` hands the page. */
export interface Hip4ActivityHistory {
  days: Block<Hip4ActivityDays>;
  hours: Block<Hip4ActivityHours>;
}
