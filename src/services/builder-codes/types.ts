import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of `GET /builder-codes/overview`: the front's own copy of the backend schemas (`src/contracts/builder-codes/*.ts`
 * in the API repo). `scripts/check-builder-codes-contract.mjs` parses the recorded answers with it.
 *
 * Units: dollars for money; volume and fills count every fill that carries a builder code, buys and sells; shares and changes are
 * fractions (0.569 = 56.9 %); times are epoch milliseconds. A figure that cannot be known is `null` with its reason, never
 * 0. Every block is `{ status, readAt, source, reasons, data }` as in the Perpetuals Overview.
 */

export type { Block };

const count = z.int();

/** A figure and, when it is null, the machine code that says why. */
export const reasonedSchema = z.object({ value: z.nullable(z.number()), reason: z.nullable(z.string()) });
export type Reasoned = z.infer<typeof reasonedSchema>;

/** The name a builder goes by: the referral code it registered (`source: "code"`), or none; `withheld` when the site does not show the code. */
export const builderNameSchema = z.object({
  text: z.nullable(z.string()),
  source: z.nullable(z.enum(["code"])),
  withheld: z.boolean(),
});
export type BuilderName = z.infer<typeof builderNameSchema>;

/** One builder in a window. `users` are the builder's own unique users: never added up across builders. */
export const builderRowSchema = z.object({
  address: z.string(),
  name: builderNameSchema,
  builderFees: z.number(),
  volume: z.number(),
  totalFees: z.number(),
  fills: count,
  users: count,
  markets: count,
});
export type BuilderRow = z.infer<typeof builderRowSchema>;

const windowSchema = z.enum(["1h", "24h", "7d", "30d"]);
export type BuilderCodesWindow = z.infer<typeof windowSchema>;

export const asOfSchema = z.object({ statsAt: z.nullable(count), rankingsAt: z.nullable(count) });
export type BuilderCodesAsOf = z.infer<typeof asOfSchema>;

/** `activity`: the ribbon, the last 24 hours. */
export const activitySchema = z.object({
  window: z.literal("24h"),
  builderFees: z.number(),
  builderFeesChange: reasonedSchema,
  builderFeesPrevious: z.nullable(z.number()),
  volume: z.number(),
  volumeChange: reasonedSchema,
  fills: count,
  activeBuilders: z.nullable(count),
  uniqueUsers: count,
  shareOfHyperliquidVolume: reasonedSchema,
});
export type BuilderCodesActivity = z.infer<typeof activitySchema>;

export const windowRowSchema = z.object({
  window: windowSchema,
  builderFees: z.number(),
  builderFeesChange: reasonedSchema,
  perDay: reasonedSchema,
  volume: z.number(),
  fills: count,
  activeBuilders: z.nullable(count),
  uniqueUsers: count,
});
export type BuilderCodesWindowRow = z.infer<typeof windowRowSchema>;
export const windowsSchema = z.object({ rows: z.array(windowRowSchema) });
export type BuilderCodesWindows = z.infer<typeof windowsSchema>;

export const topListSchema = z.object({ readAt: count, rows: z.array(builderRowSchema), sum: reasonedSchema, share: reasonedSchema });
export type BuilderCodesTopList = z.infer<typeof topListSchema>;

export const topBuildersSchema = z.object({
  window: z.literal("24h"),
  builderFees: z.nullable(topListSchema),
  volume: z.nullable(topListSchema),
  users: z.nullable(topListSchema),
});
export type BuilderCodesTopBuilders = z.infer<typeof topBuildersSchema>;

export const tierSchema = z.object({ top: count, count, share: reasonedSchema });
export type BuilderCodesTier = z.infer<typeof tierSchema>;
/** `running`: the share held by the 1, 2, 3… largest, one value a rank; null when it cannot be given, absent from an older answer. */
export const concentrationMeasureSchema = z.object({ tiers: z.array(tierSchema), others: reasonedSchema, running: z.optional(z.nullable(z.array(z.number()))) });
export type BuilderCodesConcentrationMeasure = z.infer<typeof concentrationMeasureSchema>;
export const concentrationSchema = z.object({
  window: z.literal("30d"),
  volume: z.nullable(concentrationMeasureSchema),
  builderFees: z.nullable(concentrationMeasureSchema),
});
export type BuilderCodesConcentration = z.infer<typeof concentrationSchema>;

export const feeSplitRowSchema = z.object({ window: windowSchema, totalFees: z.number(), protocolFees: z.number(), builderShare: reasonedSchema });
export type BuilderCodesFeeSplitRow = z.infer<typeof feeSplitRowSchema>;
export const feeSplitSchema = z.object({ rows: z.array(feeSplitRowSchema) });
export type BuilderCodesFeeSplit = z.infer<typeof feeSplitSchema>;

export const BUILDER_CODES_OVERVIEW_BLOCK_SCHEMAS = {
  activity: blockSchema(activitySchema),
  windows: blockSchema(windowsSchema),
  topBuilders: blockSchema(topBuildersSchema),
  concentration: blockSchema(concentrationSchema),
  feeSplit: blockSchema(feeSplitSchema),
} as const;

export const builderCodesOverviewEnvelopeSchema = z.object({ asOf: asOfSchema });

/** What `parseBuilderCodesOverview` hands the page. */
export interface BuilderCodesOverview {
  asOf: BuilderCodesAsOf;
  activity: Block<BuilderCodesActivity>;
  windows: Block<BuilderCodesWindows>;
  topBuilders: Block<BuilderCodesTopBuilders>;
  concentration: Block<BuilderCodesConcentration>;
  feeSplit: Block<BuilderCodesFeeSplit>;
}

/** Machine codes of the section (`BUILDER_CODES_REASON` in the API repo). */
export const BUILDER_CODES_REASON = {
  STATS_NOT_READ: "BUILDER_CODES_STATS_NOT_READ",
  STATS_STALE: "BUILDER_CODES_STATS_STALE",
  RANKING_NOT_READ: "BUILDER_CODES_RANKING_NOT_READ",
  RANKING_STALE: "BUILDER_CODES_RANKING_STALE",
  READS_APART: "BUILDER_CODES_READS_APART",
  VOLUME_PERIMETER_UNCONFIRMED: "BUILDER_CODES_VOLUME_PERIMETER_UNCONFIRMED",
  PREVIOUS_WEEK_UNVERIFIED: "BUILDER_CODES_PREVIOUS_WEEK_UNVERIFIED",
  WINDOW_UNDER_A_DAY: "BUILDER_CODES_WINDOW_UNDER_A_DAY",
  NO_PREVIOUS_PERIOD: "BUILDER_CODES_NO_PREVIOUS_PERIOD",
  USERS_NOT_ADDITIVE: "BUILDER_CODES_USERS_NOT_ADDITIVE",
  ZERO_TOTAL: "BUILDER_CODES_ZERO_TOTAL",
  HISTORY_NOT_READ: "BUILDER_CODES_HISTORY_NOT_READ",
  HISTORY_STALE: "BUILDER_CODES_HISTORY_STALE",
  HISTORY_EMPTY: "BUILDER_CODES_HISTORY_EMPTY",
  NOT_TRACKED: "BUILDER_CODES_NOT_TRACKED",
  HISTORY_BEHIND: "BUILDER_CODES_HISTORY_BEHIND",
  WEEK_PARTIAL: "BUILDER_CODES_WEEK_PARTIAL",
  WEEK_RUNNING: "BUILDER_CODES_WEEK_RUNNING",
  WEEK_LATE: "BUILDER_CODES_WEEK_LATE",
  WEEK_BUILDERS_MISSING: "BUILDER_CODES_WEEK_BUILDERS_MISSING",
  PREVIOUS_WEEK_PARTIAL: "BUILDER_CODES_PREVIOUS_WEEK_PARTIAL",
} as const;

/* ------------------------------------------------------------------------------------------------------------------ */
/* `GET /builder-codes/builders?window=&sort=`: the Builders tab.                                                        */
/* ------------------------------------------------------------------------------------------------------------------ */

export const BUILDER_CODES_SORTS = ["builderFees", "volume", "users", "fills"] as const;
export type BuilderCodesSort = (typeof BUILDER_CODES_SORTS)[number];
export const BUILDER_CODES_WINDOWS = ["1h", "24h", "7d", "30d"] as const;

export const rankedRowSchema = z.object({
  address: z.string(),
  name: builderNameSchema,
  builderFees: z.number(),
  volume: z.number(),
  totalFees: z.number(),
  fills: count,
  users: count,
  markets: count,
  rank: count,
  shareOfFees: reasonedSchema,
  shareOfVolume: reasonedSchema,
});
export type BuilderCodesRankedRow = z.infer<typeof rankedRowSchema>;

export const rankingSchema = z.object({
  window: windowSchema,
  sort: z.enum(BUILDER_CODES_SORTS),
  rows: z.array(rankedRowSchema),
  activeBuilders: z.nullable(count),
});
export type BuilderCodesRanking = z.infer<typeof rankingSchema>;

export const namesSchema = z.object({ listed: count, withCode: count, withoutCode: count, withheld: count });
export type BuilderCodesNames = z.infer<typeof namesSchema>;

export const BUILDER_CODES_BUILDERS_BLOCK_SCHEMAS = {
  ranking: blockSchema(rankingSchema),
  names: blockSchema(namesSchema),
} as const;

export const builderCodesBuildersEnvelopeSchema = z.object({ asOf: z.object({ statsAt: z.nullable(count), rankingAt: z.nullable(count) }) });

export interface BuilderCodesBuilders {
  asOf: { statsAt: number | null; rankingAt: number | null };
  ranking: Block<BuilderCodesRanking>;
  names: Block<BuilderCodesNames>;
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* `GET /builder-codes/builders/:address?window=`: the page of one builder.                                              */
/* ------------------------------------------------------------------------------------------------------------------ */

export const profileSchema = z.object({
  address: z.string(),
  name: builderNameSchema,
  window: windowSchema,
  builderFees: z.number(),
  builderFeesChange: reasonedSchema,
  builderFeesPrevious: z.nullable(z.number()),
  volume: z.number(),
  volumeChange: reasonedSchema,
  fills: count,
  users: count,
  usersChange: reasonedSchema,
  markets: count,
  totalFees: z.number(),
  shareOfFees: reasonedSchema,
  shareOfVolume: reasonedSchema,
});
export type BuilderCodesProfile = z.infer<typeof profileSchema>;

export const marketRowSchema = z.object({ coin: z.string(), builderFees: z.number(), volume: z.number(), fills: count, users: count, shareOfBuilderFees: reasonedSchema });
export type BuilderCodesMarketRow = z.infer<typeof marketRowSchema>;
export const marketsSchema = z.object({ rows: z.array(marketRowSchema), total: count });
export type BuilderCodesMarkets = z.infer<typeof marketsSchema>;

export const userRowSchema = z.object({ address: z.string(), builderFees: z.number(), volume: z.number(), fills: count, markets: count });
export type BuilderCodesUserRow = z.infer<typeof userRowSchema>;
export const usersSchema = z.object({ rows: z.array(userRowSchema), limit: count });
export type BuilderCodesUsers = z.infer<typeof usersSchema>;

const historyDay = z.string();
/** One calendar month of the builder: `fees` null when no day of it was read, `whole` once every day of it was. */
export const historyMonthSchema = z.object({ month: z.string(), fees: z.nullable(z.number()), days: count, daysRead: count, whole: z.boolean() });
export type BuilderCodesHistoryMonth = z.infer<typeof historyMonthSchema>;
/** The median day of the last days read against the median day of the days before them. */
export const historyChangeSchema = z.object({ recent: z.nullable(z.number()), before: z.nullable(z.number()), change: z.nullable(z.number()) });
/** One slot a UTC day, oldest first, to yesterday: null is a file not read (still to come, or missed), 0 a day without a fill. */
export const historySchema = z.object({
  days: z.array(historyDay),
  fees: z.array(z.nullable(z.number())),
  users: z.array(z.nullable(count)),
  /** Wallets that had never used this builder before that day, and the volume of the same fills. Absent from an older answer, as `months`. */
  newUsers: z.optional(z.array(z.nullable(count))),
  volume: z.optional(z.array(z.nullable(z.number()))),
  /** Its fees by month since its first day, oldest first. */
  months: z.optional(z.array(historyMonthSchema)),
  firstDay: historyDay,
  lastDay: historyDay,
  daysRead: count,
  totalFees: z.number(),
  recentDays: count,
  feesMedian: historyChangeSchema,
  usersMedian: historyChangeSchema,
  /** The same for the fees of every builder followed. */
  allFeesMedian: historyChangeSchema,
  /** The seven days in a row with the most fees; `evenShare`: their part if every day were equal. */
  best: z.nullable(z.object({ from: historyDay, to: historyDay, fees: z.number(), share: z.number(), evenShare: z.number() })),
});
export type BuilderCodesHistory = z.infer<typeof historySchema>;

export const BUILDER_CODES_BUILDER_BLOCK_SCHEMAS = {
  profile: blockSchema(profileSchema),
  markets: blockSchema(marketsSchema),
  users: blockSchema(usersSchema),
  history: blockSchema(historySchema),
} as const;

export const builderCodesBuilderEnvelopeSchema = z.object({ asOf: z.object({ builderAt: z.nullable(count), statsAt: z.nullable(count), usersAt: z.nullable(count) }) });

export interface BuilderCodesBuilder {
  asOf: { builderAt: number | null; statsAt: number | null; usersAt: number | null };
  profile: Block<BuilderCodesProfile>;
  markets: Block<BuilderCodesMarkets>;
  users: Block<BuilderCodesUsers>;
  /** Its last five weeks day by day, whatever the window. */
  history: Block<BuilderCodesHistory>;
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* `GET /builder-codes/trends?range=`: the Trends tab.                                                                   */
/* ------------------------------------------------------------------------------------------------------------------ */

export const BUILDER_CODES_TRENDS_RANGES = ["30d", "90d", "180d", "all"] as const;
export type BuilderCodesTrendsRange = (typeof BUILDER_CODES_TRENDS_RANGES)[number];
export const BUILDER_CODES_TRENDS_DEFAULT_RANGE: BuilderCodesTrendsRange = "90d";

const day = z.string();
/** One value per day of `days`; `null` is a day with no reading (never 0, never joined). */
const series = z.array(z.nullable(z.number()));

export const coverageSchema = z.object({
  range: z.enum(BUILDER_CODES_TRENDS_RANGES),
  firstDay: day,
  lastReadDay: z.nullable(day),
  daysInRange: count,
  daysRead: count,
  missingDays: z.array(day),
  tracked: count,
  /**
   * The tracked builders whose files were not read up to the last day read, each counted once, the first day that lacks
   * one of them, and how many lack every day since it. Null when none is behind; missing from an older back.
   */
  behind: z.optional(z.nullable(z.object({ builders: count, from: day, sinceFrom: z.optional(count) }))),
});
export type BuilderCodesCoverage = z.infer<typeof coverageSchema>;

export const feeSeriesSchema = z.object({ address: z.string(), name: builderNameSchema, total: z.number(), fees: series });
export type BuilderCodesFeeSeries = z.infer<typeof feeSeriesSchema>;
export const dailyFeesSchema = z.object({
  days: z.array(day),
  builders: z.array(feeSeriesSchema),
  others: z.object({ count, total: z.number(), fees: series }),
  total: series,
});
export type BuilderCodesDailyFees = z.infer<typeof dailyFeesSchema>;

/** `newPairs`: the pairs whose user had never used that builder before the day. Absent from an older answer. */
export const pairsSchema = z.object({ days: z.array(day), pairs: series, newPairs: z.optional(series) });
export type BuilderCodesPairs = z.infer<typeof pairsSchema>;
export const activeSchema = z.object({ days: z.array(day), active: series });
export type BuilderCodesActive = z.infer<typeof activeSchema>;
export const dailyConcentrationSchema = z.object({ days: z.array(day), top1: series, top5: series, top10: series });
export type BuilderCodesDailyConcentration = z.infer<typeof dailyConcentrationSchema>;

/** What each app charges, one value a day: builder fees over the volume of the same fills, in basis points. The last 30 days whatever the range. */
export const rateSeriesSchema = z.object({
  address: z.string(),
  name: builderNameSchema,
  fees: z.number(),
  volume: z.number(),
  /** `fees` over `volume`, the average weighted by volume. */
  averageBp: z.number(),
  medianBp: z.number(),
  /** Aligned to `days`; null for a day not read, or without volume. */
  bp: series,
});
export type BuilderCodesRateSeries = z.infer<typeof rateSeriesSchema>;
export const ratesSchema = z.object({ days: z.array(day), builders: z.array(rateSeriesSchema), limitsBp: z.object({ perps: z.number(), spot: z.number() }) });
export type BuilderCodesRates = z.infer<typeof ratesSchema>;

export const weekSchema = z.object({
  start: day,
  end: day,
  daysRead: count,
  /** 7 once the week is over; while it is in progress, its days up to the last one of the range. Missing from an older back. */
  daysDue: z.optional(count),
  /** Builders followed whose files stop before the last day read of the week. Missing from an older back. */
  buildersMissing: z.optional(count),
  complete: z.boolean(),
  builderFees: reasonedSchema,
  pairsPerDay: reasonedSchema,
  change: reasonedSchema,
});
export type BuilderCodesWeek = z.infer<typeof weekSchema>;
export const weeksSchema = z.object({ rows: z.array(weekSchema), complete: count, partial: count });
export type BuilderCodesWeeks = z.infer<typeof weeksSchema>;

export const recentRowSchema = z.object({ window: z.enum(["24h", "7d", "30d"]), builderFees: z.number(), previous: z.nullable(z.number()), change: reasonedSchema });
export type BuilderCodesRecentRow = z.infer<typeof recentRowSchema>;
export const recentSchema = z.object({ rows: z.array(recentRowSchema) });
export type BuilderCodesRecent = z.infer<typeof recentSchema>;

export const BUILDER_CODES_TRENDS_BLOCK_SCHEMAS = {
  coverage: blockSchema(coverageSchema),
  fees: blockSchema(dailyFeesSchema),
  pairs: blockSchema(pairsSchema),
  active: blockSchema(activeSchema),
  concentration: blockSchema(dailyConcentrationSchema),
  rates: blockSchema(ratesSchema),
  weeks: blockSchema(weeksSchema),
  recent: blockSchema(recentSchema),
} as const;

export const builderCodesTrendsEnvelopeSchema = z.object({ asOf: z.object({ historyAt: z.nullable(count), statsAt: z.nullable(count) }) });

export interface BuilderCodesTrends {
  asOf: { historyAt: number | null; statsAt: number | null };
  coverage: Block<BuilderCodesCoverage>;
  fees: Block<BuilderCodesDailyFees>;
  pairs: Block<BuilderCodesPairs>;
  active: Block<BuilderCodesActive>;
  concentration: Block<BuilderCodesDailyConcentration>;
  rates: Block<BuilderCodesRates>;
  weeks: Block<BuilderCodesWeeks>;
  recent: Block<BuilderCodesRecent>;
}
