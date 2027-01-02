import * as z from "@/lib/zod-mini";
import { blockSchema, groupStatsSchema, marketRowSchema, weightedStatsSchema, type Block } from "./types";

/**
 * Contract of `GET /perps/funding`: the front's own copy of the backend schema
 * (`src/contracts/perps/funding.ts` in the API repo), in the units of the other perps routes: a funding rate
 * is a fraction per hour (0.0000125 is 0.00125 % an hour), `fundingYr` and every `...Yr` figure are percent
 * a year, money is dollars, shares and coverage are fractions, times are epoch milliseconds. A figure that
 * cannot be known is `null`, never 0. `scripts/check-perps-contract.mjs` parses a recorded answer with it.
 *
 * Sign: a positive rate means longs pay shorts, a negative one shorts pay longs. Funding is not a direction.
 *
 * The live blocks (`headline`, `lists`, `paid`, `pairs`, `cuts`) come from the market snapshot of the moment.
 * The history blocks (`flips`, `averages`) come from our own hourly table: each hour uses the rate that was
 * PAID when one is stored and the rate SAMPLED that hour otherwise, and says which with `basis`. A history
 * figure needs 80 % of the window's hours (`coverageFloor`); below it the figure is null and `coverage` says why.
 */

const nullableNumber = z.nullable(z.number());
const count = z.int();

/** The windows of the history blocks. */
export const fundingWindowSchema = z.enum(["24h", "7d", "30d"]);
export type FundingWindow = z.infer<typeof fundingWindowSchema>;

/** Which hourly rate a history figure is made of. */
export const fundingBasisSchema = z.enum(["paid", "sampled", "mixed"]);
export type FundingBasis = z.infer<typeof fundingBasisSchema>;

/** F1: the headline. */
export const fundingHeadlineSchema = z.object({
  floorUsd: z.number(),
  /** Markets with no rate or no open interest, left out of the weighted figures. */
  skipped: count,
  /** Markets with a rate: the three counts below add up to it. */
  withRate: count,
  longsPay: count,
  shortsPay: count,
  atZero: count,
  shares: z.object({ longsPay: nullableNumber, shortsPay: nullableNumber, atZero: nullableNumber }),
  /** Annual funding in percent, weighted by open interest. Without a HIP-3 copy `all` covers the natives and `hip3` is null. */
  all: groupStatsSchema,
  native: z.nullable(groupStatsSchema),
  hip3: z.nullable(groupStatsSchema),
  /** The average of `all` minus the average without the market that moves it most, in points of annual funding. */
  effectPts: nullableNumber,
  /** The next full UTC hour: funding is paid every hour, on the hour. */
  nextPaymentAt: count,
});
export type FundingHeadline = z.infer<typeof fundingHeadlineSchema>;

/** F2: the highest and the lowest rates among the markets at or above the open interest floor. */
export const fundingListsSchema = z.object({
  floorUsd: z.number(),
  eligible: count,
  /** Highest annual funding first. */
  highest: z.array(marketRowSchema),
  /** Lowest annual funding first. */
  lowest: z.array(marketRowSchema),
});
export type FundingLists = z.infer<typeof fundingListsSchema>;

/** One market's dollars a day. */
export const fundingPaidRowSchema = z.object({
  id: z.string(),
  /** rate x 24 x open interest at the mark. Positive: longs pay shorts. */
  usd: z.number(),
});
export type FundingPaidRow = z.infer<typeof fundingPaidRowSchema>;

/** F3: what one side pays the other in a day if the rates and positions stayed as they are. */
export const fundingPaidSchema = z.object({
  /** Always true: the open interest is valued at the mark, the protocol settles on the oracle price. Not a payment that was made. */
  approx: z.literal(true),
  approxReason: z.literal("OI_AT_MARK"),
  markets: count,
  longsPayUsd: nullableNumber,
  /** What shorts pay longs a day, as a positive amount. */
  shortsPayUsd: nullableNumber,
  /** The market that moves the most dollars a day (either side). */
  largest: z.nullable(fundingPaidRowSchema),
  /** The ten largest markets' part of all the dollars that move a day (both sides added). */
  topShare: nullableNumber,
  /** Every market of the figures, the one that moves the most dollars first. */
  rows: z.array(fundingPaidRowSchema),
});
export type FundingPaid = z.infer<typeof fundingPaidSchema>;

const fundingPairSideSchema = z.object({
  id: z.string(),
  dex: z.nullable(z.string()),
  fundingRate: z.number(),
  fundingYr: z.number(),
  oiUsd: z.number(),
  markPx: z.number(),
});
export type FundingPairSide = z.infer<typeof fundingPairSideSchema>;

/** One asset listed twice or more (the same ticker on two venues of Hyperliquid). */
export const fundingPairSchema = z.object({
  ticker: z.string(),
  listings: count,
  /** The listing with the higher rate, and the one with the lower rate. */
  high: fundingPairSideSchema,
  low: fundingPairSideSchema,
  /** high rate minus low rate, a fraction per hour; never negative. */
  spread: z.number(),
  /** The same gap in points of annual funding. */
  gapYr: z.number(),
  /** The smaller open interest of the two sides: the gap cannot be traded for more than that. */
  thinOiUsd: z.number(),
  /** Both sides have an open interest at or above the floor. */
  aboveFloor: z.boolean(),
});
export type FundingPair = z.infer<typeof fundingPairSchema>;

/** F4: the same asset on several venues. */
export const fundingPairsSchema = z.object({
  floorUsd: z.number(),
  /** Two listings must have mark prices this close (a fraction) to be one asset. */
  priceTolerance: z.number(),
  tickers: count,
  aboveFloor: count,
  /** Tickers left out because their listings are not one asset (mark prices too far apart). */
  rejected: z.array(z.string()),
  /** Pairs above the floor first, then the others, the largest gap first. */
  rows: z.array(fundingPairSchema),
});
export type FundingPairs = z.infer<typeof fundingPairsSchema>;

/** One DEX or one category. */
export const fundingCutRowSchema = z.object({
  /** The DEX (`native` for the main one) or the lower-case category key. */
  key: z.string(),
  markets: count,
  oiUsd: nullableNumber,
  longsPay: count,
  shortsPay: count,
  /** Annual funding in percent weighted by open interest, over the markets that have both (`stats.n`). */
  stats: weightedStatsSchema,
});
export type FundingCutRow = z.infer<typeof fundingCutRowSchema>;

/** F5: the funding by DEX and by category, the largest open interest first. */
export const fundingCutsSchema = z.object({
  byDex: z.array(fundingCutRowSchema),
  /** Null without a categories copy: the HIP-3 markets cannot be placed. */
  byCategory: z.nullable(z.array(fundingCutRowSchema)),
});
export type FundingCuts = z.infer<typeof fundingCutsSchema>;

/** One window of a history block, as a whole. */
const windowFigureShape = {
  /** How many UTC hours the window counts, the hour in progress included. */
  hours: count,
  /** Markets that reach the coverage floor in the window. */
  qualified: count,
  /** `paid` when every hour behind the window's figures was paid, `sampled` when none was, `mixed` otherwise; null without a figure. */
  basis: z.nullable(fundingBasisSchema),
};

/** One market's sign change in a window. */
export const fundingFlipRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  dex: z.nullable(z.string()),
  /** The rate of the first hour with a value in the window and the one of the last, fractions per hour. */
  from: z.number(),
  to: z.number(),
  /** `toLongsPay`: shorts paid at the start, longs pay at the end. */
  direction: z.enum(["toLongsPay", "toShortsPay"]),
  oiUsd: nullableNumber,
  /** Hours with a value over the window's hours. */
  coverage: z.number(),
  basis: fundingBasisSchema,
});
export type FundingFlipRow = z.infer<typeof fundingFlipRowSchema>;

const fundingFlipWindowSchema = z.object({
  ...windowFigureShape,
  /** Markets that flipped: more than `rows` when the list is cut. */
  count,
  /** The largest open interest first, at most 50. */
  rows: z.array(fundingFlipRowSchema),
});
export type FundingFlipWindow = z.infer<typeof fundingFlipWindowSchema>;

/** F6: markets whose rate changed side between the first and the last hour of a window (24 h and 7 d). */
export const fundingFlipsSchema = z.object({
  coverageFloor: z.number(),
  windows: z.object({ "24h": fundingFlipWindowSchema, "7d": fundingFlipWindowSchema }),
});
export type FundingFlips = z.infer<typeof fundingFlipsSchema>;

/** One market's average over one window. */
export const fundingAverageCellSchema = z.object({
  /** Mean of the hourly rates that have a value, a fraction per hour. Null under the coverage floor. */
  avg: nullableNumber,
  /** The same in percent a year. */
  avgYr: nullableNumber,
  /** Hours with a value over the window's hours, 0 to 1. */
  coverage: z.number(),
  hours: count,
  basis: z.nullable(fundingBasisSchema),
});
export type FundingAverageCell = z.infer<typeof fundingAverageCellSchema>;

export const fundingAverageRowSchema = z.object({
  id: z.string(),
  "24h": fundingAverageCellSchema,
  "7d": fundingAverageCellSchema,
  "30d": fundingAverageCellSchema,
});
export type FundingAverageRow = z.infer<typeof fundingAverageRowSchema>;

/** F7: the average rate of each market over 24 h, 7 d and 30 d, from our own hourly table. */
export const fundingAveragesSchema = z.object({
  coverageFloor: z.number(),
  windows: z.object({ "24h": z.object(windowFigureShape), "7d": z.object(windowFigureShape), "30d": z.object(windowFigureShape) }),
  /** Every tradable market, the largest open interest first. */
  rows: z.array(fundingAverageRowSchema),
});
export type FundingAverages = z.infer<typeof fundingAveragesSchema>;

/** The schema of each block of the answer, by name. */
export const FUNDING_BLOCK_SCHEMAS = {
  headline: blockSchema(fundingHeadlineSchema),
  lists: blockSchema(fundingListsSchema),
  paid: blockSchema(fundingPaidSchema),
  pairs: blockSchema(fundingPairsSchema),
  cuts: blockSchema(fundingCutsSchema),
  flips: blockSchema(fundingFlipsSchema),
  averages: blockSchema(fundingAveragesSchema),
} as const;

/** The envelope of the answer, outside its blocks. */
export const fundingEnvelopeSchema = z.object({
  /** When the backend built this answer. */
  updatedAt: count,
  /** Id of the market snapshot the live blocks come from (the `seq` of `GET /perps/markets`). Null when there was none. */
  seq: z.nullable(count),
});

/**
 * The answer of `GET /perps/funding`. Each block is parsed on its own (see `parseFunding`), so a block that
 * drifts shows its panel in error and never takes the page down.
 */
export interface PerpsFunding {
  updatedAt: number;
  seq: number | null;
  headline: Block<FundingHeadline>;
  lists: Block<FundingLists>;
  paid: Block<FundingPaid>;
  pairs: Block<FundingPairs>;
  cuts: Block<FundingCuts>;
  flips: Block<FundingFlips>;
  averages: Block<FundingAverages>;
}
