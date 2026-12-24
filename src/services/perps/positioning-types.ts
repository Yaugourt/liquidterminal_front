import * as z from "@/lib/zod-mini";
import { hourlyCoverageSchema, hourlyGapSchema } from "./funding-history-types";
import { blockSchema, type Block } from "./types";

/**
 * Contract of `GET /perps/positioning`, `/perps/positioning/coin`, `/perps/positioning/leaderboard` and
 * `/perps/positioning/hip3-leaderboard`: the front's own copy of the backend schemas
 * (`src/contracts/perps/positioning.ts` in the API repo). `scripts/check-perps-contract.mjs` parses recorded
 * answers with it.
 *
 * Whose positions these are. The cohort is our own construct: the first 50 wallets by 24 h volume, then the best
 * 24 h results, until 80, read on native perpetuals only (no HIP-3 market). Every figure of the book, the table of
 * coins, the members and the history is about that cohort, never about the market or about traders in general.
 * The cohort is picked again at every reading, so a move can come from the list; the churn says how much of it did.
 *
 * Units: money is dollars, shares are fractions (0.56 is 56 %), times are epoch milliseconds, absence is `null`
 * and never 0. A share of the cohort's own exposure is long over long plus short; a share of open interest is the
 * cohort's long (or short) notional over the market's open interest.
 */

/** The windows of a history request, in hours. */
export type PositioningHours = 24 | 168 | 720;

/** The windows of the history, in order. */
export const POSITIONING_HOURS: readonly PositioningHours[] = [24, 168, 720];

const nullableNumber = z.nullable(z.number());
const count = z.int();

/** Which of the two lists put a wallet in the cohort; `both` when it is on the two. */
export const positioningPickedBySchema = z.enum(["volume", "result", "both"]);
export type PositioningPickedBy = z.infer<typeof positioningPickedBySchema>;

/** One wallet of the cohort: what it holds and why it is in. */
export const memberSchema = z.object({
  address: z.string(),
  pickedBy: positioningPickedBySchema,
  /** Sum of the wallet's open positions' notionals, long and short. */
  grossNotional: z.number(),
  longNotional: z.number(),
  shortNotional: z.number(),
  /** Long minus short. */
  netNotional: z.number(),
  positions: count,
  /** Equity of the account; null when the state does not say. */
  accountValueUsd: nullableNumber,
  /** The wallet's three largest positions by notional. */
  topCoins: z.array(z.object({ coin: z.string(), notional: z.number(), side: z.enum(["long", "short"]) })),
  /** What the selection lists said of the wallet over the last 24 h; null when the list did not carry it. */
  volume24hUsd: nullableNumber,
  pnl24hUsd: nullableNumber,
  /** 0 to 1. */
  winRate24h: nullableNumber,
  trades24h: z.nullable(count),
});
export type PositioningMember = z.infer<typeof memberSchema>;

/** P1: the cohort's whole book. */
export const positioningTotalsSchema = z.object({
  longNotional: z.number(),
  shortNotional: z.number(),
  netNotional: z.number(),
  /** Long plus short. */
  grossNotional: z.number(),
  /** Long over gross; null when the cohort holds nothing. */
  longShare: nullableNumber,
  /** Open positions, by side. */
  longPositions: count,
  shortPositions: count,
  /** Coins with at least one position, and of them those with enough wallets to have an hourly history. */
  markets: count,
  marketsWithHistory: count,
  /** The ten largest coins' part of the gross exposure; null when the cohort holds nothing. */
  top10Share: nullableNumber,
  /** The largest coin by gross exposure; null when the cohort holds nothing. */
  top: z.nullable(z.object({ coin: z.string(), grossNotional: z.number() })),
  /** Gross exposure over the wallets read; null when none was read. */
  perWallet: nullableNumber,
  tradersScanned: count,
  cohortSize: count,
});
export type PositioningTotals = z.infer<typeof positioningTotalsSchema>;

/** One coin of the table. */
export const positioningCoinRowSchema = z.object({
  coin: z.string(),
  longNotional: z.number(),
  shortNotional: z.number(),
  netNotional: z.number(),
  grossNotional: z.number(),
  /** Long over long plus short of the cohort's own exposure on this coin. */
  longShare: nullableNumber,
  longCount: count,
  shortCount: count,
  traderCount: count,
  /** True when `traderCount` reaches the minimum a coin needs to have an hourly history. */
  hasHistory: z.boolean(),
  /** The market's open interest in dollars at `oiReadAt`; null when the market has none, or is not in the snapshot. */
  oiUsd: nullableNumber,
  /** The cohort's long (short) notional over `oiUsd`; null when `oiUsd` is null or 0. */
  longShareOfOi: nullableNumber,
  shortShareOfOi: nullableNumber,
});
export type PositioningCoinRow = z.infer<typeof positioningCoinRowSchema>;

export const positioningCoinsSchema = z.object({
  /** The coins the cohort holds, largest gross exposure first. */
  rows: z.array(positioningCoinRowSchema),
  /** When the market snapshot the open interest comes from was read; null without one. */
  oiReadAt: z.nullable(z.int()),
  /** Wallets a coin needs to be kept in the hourly table. */
  minTraders: count,
});
export type PositioningCoins = z.infer<typeof positioningCoinsSchema>;

/** The cohort: how it is made, how big, how much it moved. */
export const positioningCohortSchema = z.object({
  /** Wallets picked, and of them wallets whose state was read. */
  size: count,
  scanned: count,
  /** The rule: the first `byVolume` by 24 h volume, then the best 24 h results, until `cap`. */
  /** `nativeOnly`: a wallet with no native volume over 24 hours is left out (absent from an older back). */
  definition: z.object({ cap: count, byVolume: count, byResult: count, nativeOnly: z.optional(z.boolean()) }),
  /** Members that are on both lists; null without the members copy. */
  onBothLists: z.nullable(count),
  /** Who entered and who left between two neighbouring hours, at the latest hour that has both; null when no two neighbouring hours are stored. */
  churn: z.nullable(z.object({ hourMs: count, size: count, entered: count, left: count })),
});
export type PositioningCohort = z.infer<typeof positioningCohortSchema>;

export const positioningMembersSchema = z.object({ rows: z.array(memberSchema) });
export type PositioningMembers = z.infer<typeof positioningMembersSchema>;

/** The cohort's long share over the window, as parallel arrays on one axis of hours. */
export const positioningSeriesSchema = z.object({
  /** Hour labels, epoch ms, one hour apart, oldest first. */
  times: z.array(count),
  longNotional: z.array(nullableNumber),
  shortNotional: z.array(nullableNumber),
  netNotional: z.array(nullableNumber),
  longShare: z.array(nullableNumber),
  tradersScanned: z.array(z.nullable(count)),
  /** The stored cohort's size, and who entered and left since the hour before (null where either hour has no cohort). */
  cohortSize: z.array(z.nullable(count)),
  entered: z.array(z.nullable(count)),
  left: z.array(z.nullable(count)),
  /** Missing hours AFTER the first hour that has a row. */
  gaps: z.array(hourlyGapSchema),
  coverage: hourlyCoverageSchema,
  /** The long share over the window; null when no hour has a row. */
  summary: z.nullable(
    z.object({
      first: z.number(),
      last: z.number(),
      /** `last` minus `first`, in fraction points (0.012 is 1.2 points). */
      change: z.number(),
      high: z.object({ hourMs: count, value: z.number() }),
      low: z.object({ hourMs: count, value: z.number() }),
      /** Hours with a row above 50 % long, and hours with a row. */
      hoursAboveHalf: count,
      hours: count,
    })
  ),
});
export type PositioningSeries = z.infer<typeof positioningSeriesSchema>;

/** The schema of each block of the answer, by name. */
export const POSITIONING_BLOCK_SCHEMAS = {
  totals: blockSchema(positioningTotalsSchema),
  coins: blockSchema(positioningCoinsSchema),
  cohort: blockSchema(positioningCohortSchema),
  members: blockSchema(positioningMembersSchema),
  history: blockSchema(positioningSeriesSchema),
} as const;

/** The envelope of the answer, outside its blocks. */
export const positioningEnvelopeSchema = z.object({
  /** When the loop read the positions (epoch ms); null without a copy. */
  updatedAt: z.nullable(z.int()),
  hours: z.union([z.literal(24), z.literal(168), z.literal(720)]),
});

/** The answer of `GET /perps/positioning`. Each block is parsed on its own (see `parsePositioning`). */
export interface PerpsPositioning {
  updatedAt: number | null;
  hours: PositioningHours;
  totals: Block<PositioningTotals>;
  coins: Block<PositioningCoins>;
  cohort: Block<PositioningCohort>;
  members: Block<PositioningMembers>;
  history: Block<PositioningSeries>;
}

/** One coin's holdings over the window. An hour with fewer than the minimum of wallets has no row: null, never 0. */
export const positioningCoinSeriesSchema = z.object({
  times: z.array(count),
  longNotional: z.array(nullableNumber),
  shortNotional: z.array(nullableNumber),
  netNotional: z.array(nullableNumber),
  /** Long over long plus short; null where the hour has no row. */
  longShare: z.array(nullableNumber),
  longCount: z.array(z.nullable(count)),
  shortCount: z.array(z.nullable(count)),
  traderCount: z.array(z.nullable(count)),
  gaps: z.array(hourlyGapSchema),
  coverage: hourlyCoverageSchema,
});
export type PositioningCoinSeries = z.infer<typeof positioningCoinSeriesSchema>;

export const POSITIONING_COIN_BLOCK_SCHEMA = blockSchema(positioningCoinSeriesSchema);

export const positioningCoinEnvelopeSchema = z.object({
  updatedAt: z.int(),
  /** The market as the market list names it, whatever case the request used. */
  market: z.string(),
  hours: z.union([z.literal(24), z.literal(168), z.literal(720)]),
});

/** The answer of `GET /perps/positioning/coin`: one block, `series`. */
export interface PerpsPositioningCoin {
  updatedAt: number;
  market: string;
  hours: PositioningHours;
  series: Block<PositioningCoinSeries>;
}

/** The windows of the traders' ranking and what it ranks by. */
export type LeaderboardWindow = "7d" | "30d" | "all";
export type LeaderboardBy = "pnl" | "volume";

/** One address of the traders' ranking over a window. Volume, results and fees are of the window; `unrealizedPnlUsd` and `accountValueUsd` are of the moment the ranking was made. */
export const leaderboardRowSchema = z.object({
  rank: count,
  address: z.string(),
  volumeUsd: z.number(),
  realizedPnlUsd: z.number(),
  /** Below zero is a rebate. */
  feesUsd: z.number(),
  /** Realized result minus fees. */
  netPnlUsd: z.number(),
  fills: count,
  /** Closed trades, wins and losses (breakeven trades are in neither). */
  trades: count,
  wins: count,
  losses: count,
  /** 0 to 1; null when the address closed no trade. */
  winRate: nullableNumber,
  /** Net result over volume, as a percentage the provider computes. */
  pnlPct: nullableNumber,
  unrealizedPnlUsd: nullableNumber,
  accountValueUsd: nullableNumber,
  /** Whether the address is in the cohort of the last reading; null without the members copy. */
  inCohort: z.nullable(z.boolean()),
});
export type LeaderboardRow = z.infer<typeof leaderboardRowSchema>;

export const leaderboardDataSchema = z.object({
  /** Addresses ranked in all (not just the page); null when the provider does not say. */
  total: z.nullable(count),
  /** When the provider computed the ranking; null when it does not say. */
  refreshedAt: z.nullable(z.int()),
  rows: z.array(leaderboardRowSchema),
});
export type LeaderboardData = z.infer<typeof leaderboardDataSchema>;

export const POSITIONING_LEADERBOARD_BLOCK_SCHEMA = blockSchema(leaderboardDataSchema);

export const positioningLeaderboardEnvelopeSchema = z.object({
  updatedAt: z.int(),
  window: z.enum(["7d", "30d", "all"]),
  by: z.enum(["pnl", "volume"]),
});

/** The answer of `GET /perps/positioning/leaderboard`: one block, `ranking`. */
export interface PerpsPositioningLeaderboard {
  updatedAt: number;
  window: LeaderboardWindow;
  by: LeaderboardBy;
  ranking: Block<LeaderboardData>;
}

/** One address of the HIP-3 ranking: no window is published, the provider ranks over a rolling one. */
export const hip3LeaderboardRowSchema = z.object({
  rank: count,
  address: z.string(),
  volumeUsd: z.number(),
  feesUsd: z.number(),
  trades: count,
  realizedPnlUsd: z.number(),
  inCohort: z.nullable(z.boolean()),
});
export type Hip3LeaderboardRow = z.infer<typeof hip3LeaderboardRowSchema>;

export const hip3LeaderboardDataSchema = z.object({ rows: z.array(hip3LeaderboardRowSchema) });
export type Hip3LeaderboardData = z.infer<typeof hip3LeaderboardDataSchema>;

export const POSITIONING_HIP3_BLOCK_SCHEMA = blockSchema(hip3LeaderboardDataSchema);

export const positioningHip3EnvelopeSchema = z.object({ updatedAt: z.int() });

/** The answer of `GET /perps/positioning/hip3-leaderboard`: one block, `ranking`. */
export interface PerpsPositioningHip3Leaderboard {
  updatedAt: number;
  ranking: Block<Hip3LeaderboardData>;
}
