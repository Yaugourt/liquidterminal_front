import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of `GET /builder-codes/overview`: the front's own copy of the backend schemas (`src/contracts/builder-codes/*.ts`
 * in the API repo). `scripts/check-builder-codes-contract.mjs` parses the recorded answers with it.
 *
 * Units: dollars for money; a volume counts the BUYER side of each fill; fills count both sides; shares and changes are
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
export const concentrationMeasureSchema = z.object({ tiers: z.array(tierSchema), others: reasonedSchema });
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

export const BUILDER_CODES_BUILDER_BLOCK_SCHEMAS = {
  profile: blockSchema(profileSchema),
  markets: blockSchema(marketsSchema),
  users: blockSchema(usersSchema),
} as const;

export const builderCodesBuilderEnvelopeSchema = z.object({ asOf: z.object({ builderAt: z.nullable(count), statsAt: z.nullable(count), usersAt: z.nullable(count) }) });

export interface BuilderCodesBuilder {
  asOf: { builderAt: number | null; statsAt: number | null; usersAt: number | null };
  profile: Block<BuilderCodesProfile>;
  markets: Block<BuilderCodesMarkets>;
  users: Block<BuilderCodesUsers>;
}
