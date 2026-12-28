import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of `GET /spot/overview`: the front's own copy of the backend schemas (`src/contracts/spot/overview.ts` in the
 * API repo). `scripts/check-spot-contract.mjs` parses the recorded answers with it.
 *
 * Units: volumes are US dollars (the pair's notional times the price of its quote token against USDC); changes and shares
 * are fractions, and every share is a share of the whole spot volume; auction prices are HYPE; times are epoch
 * milliseconds; a day is a UTC day named by its first instant. Absence is `null`, a true zero stays 0. Every block is
 * `{ status, readAt, source, reasons, data }` as in the Perpetuals Overview.
 *
 * A token is identified by its `index`, a pair by its `coin` (`PURR/USDC` or `@107`): two tokens may carry the same name.
 */

export type { Block };

const time = z.int();
const count = z.int();
const nullableNumber = z.nullable(z.number());

export const spotTokenRefSchema = z.object({ index: count, name: z.string() });
export type SpotTokenRef = z.infer<typeof spotTokenRefSchema>;

/** A pair as every route of the section names it; `name` is what a reader sees: `HYPE/USDC`. */
export const spotPairShape = { coin: z.string(), name: z.string(), base: spotTokenRefSchema, quote: spotTokenRefSchema };

/**
 * Why a token has no verified market cap, in the ONE order in which the back tries them (the first that holds is given,
 * on every page of the section).
 */
export const SPOT_CAP_REASONS = ["details_unread", "placeholder_supply", "bridged", "new_token", "no_price", "holders_unread", "system_reserve", "one_holder"] as const;
export type SpotCapReason = (typeof SPOT_CAP_REASONS)[number];

/** A token deployed less than this many days before the read is new: it has no market cap. The back applies the same rule. */
export const SPOT_NEW_TOKEN_DAYS = 60;

/** `usd` is null exactly when `reason` is not. `largestHolderShare` is given with `one_holder` and `system_reserve`. */
export const spotMarketCapSchema = z.object({ usd: nullableNumber, reason: z.nullable(z.enum(SPOT_CAP_REASONS)), largestHolderShare: nullableNumber });
export type SpotMarketCap = z.infer<typeof spotMarketCapSchema>;

/** `glance`: the spot market over 24 hours. `activePairs` traded; `hype` adds up every pair whose base is HYPE. */
export const glanceSchema = z.object({
  volume24h: z.number(),
  largestPair: z.nullable(z.object({ ...spotPairShape, volume24h: z.number() })),
  pairs: z.object({ total: count, active: count }),
  tokens: z.object({ total: count, withPair: count }),
  hype: z.object({ volume24h: z.number(), share: nullableNumber, pairs: count }),
  top5: z.object({ tokens: z.array(spotTokenRefSchema), volume24h: z.number(), share: nullableNumber }),
});
export type SpotGlance = z.infer<typeof glanceSchema>;

/** `fees`: what the spot market paid between two readings of the cumulative fee counters, about 24 hours apart. */
export const feesSchema = z.object({ from: time, to: time, spotUsd: z.number(), shareOfAllFees: nullableNumber });
export type SpotFees = z.infer<typeof feesSchema>;

/**
 * `days`: the complete UTC days, the oldest first, the day in progress never in it. The volume of a pair on a day is the
 * base volume of its daily candle times the close. `pairsRead` of `pairsTotal` pairs have their candles: the totals are
 * those of the whole market only when the two are equal.
 */
export const daysSchema = z.object({
  points: z.array(z.object({ at: time, hypeUsdc: z.number(), others: z.number() })),
  pairsRead: count,
  pairsTotal: count,
});
export type SpotDays = z.infer<typeof daysSchema>;
export type SpotDayPoint = SpotDays["points"][number];

const moverSchema = z.object({ ...spotPairShape, price: z.number(), change24h: z.number(), volume24h: z.number() });
export type SpotMover = z.infer<typeof moverSchema>;

/** `movers`: per minimum volume, the pairs counted and the largest rises and falls (mark against the mark 24 h before). */
export const moversSchema = z.object({
  floors: z.array(z.object({ minVolumeUsd: z.number(), counted: count, up: count, down: count, flat: count, gainers: z.array(moverSchema), losers: z.array(moverSchema) })),
});
export type SpotMovers = z.infer<typeof moversSchema>;
export type SpotMoverFloor = SpotMovers["floors"][number];

const tokenRowSchema = z.object({
  token: spotTokenRefSchema,
  volume24h: z.number(),
  share: nullableNumber,
  cumulativeShare: nullableNumber,
  bridged: z.nullable(z.boolean()),
  /** Given while the token is under `SPOT_NEW_TOKEN_DAYS` days old. */
  ageDays: z.nullable(count),
  marketCap: spotMarketCapSchema,
});
export type SpotTokenRow = z.infer<typeof tokenRowSchema>;

/** `tokens`: the tokens with the most volume over all their pairs. `holdersReadAt`: the oldest holder list the caps used. */
export const tokensSchema = z.object({
  rows: z.array(tokenRowSchema),
  volume24h: z.number(),
  share: nullableNumber,
  verifiedCaps: count,
  holdersReadAt: z.nullable(time),
});
export type SpotTokens = z.infer<typeof tokensSchema>;

const quoteRowSchema = z.object({ token: spotTokenRefSchema, pairs: count, activePairs: count, volume24h: z.number(), share: nullableNumber, priceUsdc: nullableNumber });
export type SpotQuoteRow = z.infer<typeof quoteRowSchema>;

/** `quotes`: the tokens the pairs are quoted in, the largest first. `unpricedPairs` are left out of every volume. */
export const quotesSchema = z.object({ rows: z.array(quoteRowSchema), unpricedPairs: count });
export type SpotQuotes = z.infer<typeof quotesSchema>;

/**
 * `bridged`: the tokens deployed by a known bridge deployer. `deployerUnread` counts the tokens not asked yet (0 in normal
 * times): while it is above 0, `tokens` is a floor. `withoutDetails` counts the tokens Hyperliquid gives no details for and no
 * past sale names beyond doubt: none of them has a pair, so none weighs on the volume.
 */
/**
 * `figuresReady` false (a cold start of the API, while the most traded tokens are not tried): no bridged figure is shown,
 * the zeros beside it are not measures. Optional, so an API from before the field still fits.
 */
export const bridgedSchema = z.object({ figuresReady: z.optional(z.boolean()), tokens: count, activeTokens: count, volume24h: z.number(), share: nullableNumber, knownDeployers: count, deployerUnread: count, withoutDetails: count });
export type SpotBridged = z.infer<typeof bridgedSchema>;

export const deployRowSchema = z.object({
  token: spotTokenRefSchema,
  /** False when Hyperliquid gives no details for the token: what was paid, when and by whom are then null. */
  read: z.boolean(),
  hasPair: z.boolean(),
  paidHype: nullableNumber,
  deployedAt: z.nullable(time),
  deployer: z.nullable(z.string()),
  /** Null without a pair. */
  volume24h: nullableNumber,
});
export type SpotDeployRow = z.infer<typeof deployRowSchema>;

/** `deploys`: the tokens with the highest indexes. */
export const deploysSchema = z.object({ rows: z.array(deployRowSchema) });
export type SpotDeploys = z.infer<typeof deploysSchema>;

/**
 * `auction`: the slot of the spot deploy auction. `priceHype` is null once the slot is sold; `soldHype` is then what was
 * paid. `sales30d` and `atFloor30d` are null when the list of sales has no copy.
 */
export const auctionSchema = z.object({
  startAt: time,
  endAt: time,
  startHype: z.number(),
  priceHype: nullableNumber,
  soldHype: nullableNumber,
  floorHype: z.number(),
  sales30d: z.nullable(count),
  atFloor30d: z.nullable(count),
});
export type SpotAuction = z.infer<typeof auctionSchema>;

export const SPOT_OVERVIEW_BLOCK_SCHEMAS = {
  glance: blockSchema(glanceSchema),
  fees: blockSchema(feesSchema),
  days: blockSchema(daysSchema),
  movers: blockSchema(moversSchema),
  tokens: blockSchema(tokensSchema),
  quotes: blockSchema(quotesSchema),
  bridged: blockSchema(bridgedSchema),
  deploys: blockSchema(deploysSchema),
  auction: blockSchema(auctionSchema),
} as const;

/** The part of the answer that must be right for it to be read at all. */
export const spotOverviewEnvelopeSchema = z.object({ asOf: time });

/** What `parseSpotOverview` hands the page. */
export interface SpotOverview {
  /** When the answer was built. */
  asOf: number;
  glance: Block<SpotGlance>;
  fees: Block<SpotFees>;
  days: Block<SpotDays>;
  movers: Block<SpotMovers>;
  tokens: Block<SpotTokens>;
  quotes: Block<SpotQuotes>;
  bridged: Block<SpotBridged>;
  deploys: Block<SpotDeploys>;
  auction: Block<SpotAuction>;
}
