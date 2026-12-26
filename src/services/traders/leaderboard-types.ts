import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { FILE_WINDOWS } from "./types";

/**
 * Contract of `GET /traders/leaderboard`: the front's copy of the backend schema (`src/contracts/traders/leaderboard.ts`
 * in the API repo). Two sources never mixed in one rank: `listed`, the accounts of Hyperliquid's ranking file (sorted and
 * searched by the API), and `ranked`, the data source's ranking of every address that traded (its first 100 of a window,
 * by result or volume). An address has one account value on the page: the file's, with the time the file was read.
 * Dollars are USD, ROI and shares are fractions, times are epoch milliseconds, a missing figure is `null` with a reason.
 */

const int = z.int();
const nullableNumber = z.nullable(z.number());

export const LEADERBOARD_SOURCES = ["listed", "ranked"] as const;
export type LeaderboardSource = (typeof LEADERBOARD_SOURCES)[number];
export const LEADERBOARD_SORTS = ["gains", "losses", "volume", "value", "roi"] as const;
export type LeaderboardSort = (typeof LEADERBOARD_SORTS)[number];
const windowSchema = z.enum(FILE_WINDOWS);

export const leaderboardRequestSchema = z.object({
  source: z.enum(LEADERBOARD_SOURCES),
  window: windowSchema,
  sort: z.enum(LEADERBOARD_SORTS),
  limit: int,
  q: z.nullable(z.string()),
  noVolume: z.boolean(),
});
export type LeaderboardRequest = z.infer<typeof leaderboardRequestSchema>;

export const leaderboardGlanceSchema = z.object({
  window: windowSchema,
  listed: int,
  traded: int,
  noVolume: int,
  ranked: z.nullable(z.object({ count: int, rankedAt: z.nullable(int) })),
  roiFloor: z.object({ value: z.number(), volume: z.number(), eligible: int }),
});
export type LeaderboardGlance = z.infer<typeof leaderboardGlanceSchema>;

const choice = <T extends z.ZodMiniType>(value: T) => z.object({ value, available: z.boolean(), reason: z.nullable(z.string()) });

export const leaderboardRowSchema = z.object({
  vault: z.nullable(z.boolean()),
  name: z.nullable(z.string()),
  rank: int,
  address: z.string(),
  result: z.number(),
  volume: z.number(),
  roi: nullableNumber,
  roiReason: z.nullable(z.string()),
  account: nullableNumber,
  fills: z.nullable(int),
  roundTrips: z.nullable(int),
  winRate: nullableNumber,
  winRateReason: z.nullable(z.string()),
  netPerVolume: nullableNumber,
});
export type LeaderboardRow = z.infer<typeof leaderboardRowSchema>;

export const leaderboardTableSchema = z.object({
  source: z.enum(LEADERBOARD_SOURCES),
  window: windowSchema,
  sort: z.enum(LEADERBOARD_SORTS),
  sorts: z.array(choice(z.enum(LEADERBOARD_SORTS))),
  windows: z.array(choice(windowSchema)),
  total: int,
  max: int,
  search: z.object({ applied: z.boolean(), reason: z.nullable(z.string()) }),
  rankedAt: z.nullable(int),
  accountReadAt: z.nullable(int),
  rows: z.array(leaderboardRowSchema),
});
export type LeaderboardTable = z.infer<typeof leaderboardTableSchema>;

export const leaderboardStayingSchema = z.object({
  top: int,
  pairs: z.array(z.object({ a: windowSchema, b: windowSchema, count: int })),
  allFour: int,
});
export type LeaderboardStaying = z.infer<typeof leaderboardStayingSchema>;

export const TRADERS_LEADERBOARD_BLOCK_SCHEMAS = {
  glance: blockSchema(leaderboardGlanceSchema),
  table: blockSchema(leaderboardTableSchema),
  staying: blockSchema(leaderboardStayingSchema),
};

export const tradersLeaderboardEnvelopeSchema = z.object({ request: leaderboardRequestSchema });

export interface TradersLeaderboard {
  request: LeaderboardRequest;
  glance: Block<LeaderboardGlance>;
  table: Block<LeaderboardTable>;
  staying: Block<LeaderboardStaying>;
}

/** What the page asks for. The API may apply another choice when its source cannot give this one; `request` says which. */
export interface LeaderboardQuery {
  source: LeaderboardSource;
  window: (typeof FILE_WINDOWS)[number];
  sort: LeaderboardSort;
  limit: number;
  q: string;
  noVolume: boolean;
}
