import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { SPOT_CAP_REASONS } from "./types";

/**
 * Contract of `GET /spot/tokens`: the front's own copy of the backend schemas (`src/contracts/spot/tokens.ts` in the API
 * repo). `scripts/check-spot-contract.mjs` parses the recorded answers with it. Envelope, units and the market cap rule
 * are those of the Overview (`types.ts`); supplies and balances are in the token itself. A figure that cannot be known is
 * `null` with its reason beside it, never 0. A token is identified by its `index`: two may carry one name. A "base token"
 * is the base of at least one pair: only those have a price, a volume and a supply in the market reading.
 */

const time = z.int();
const count = z.int();
const nullableNumber = z.nullable(z.number());

/** Why there is no volume: in no pair; only ever the quote of its pairs; no pair of it priced; nothing known of them. */
export const SPOT_TOKEN_VOLUME_REASONS = ["no_pair", "quote_only", "unpriced_quote", "no_context"] as const;
/** Why there is no price: as for the volume; no pair against USDC; its book has no best bid and ask. */
export const SPOT_TOKEN_PRICE_REASONS = ["no_pair", "quote_only", "no_usdc_pair", "no_context", "no_mid"] as const;
/** Why there is no supply: the market reading gives one to base tokens only; the figure is the technical maximum. */
export const SPOT_TOKEN_SUPPLY_REASONS = ["no_pair", "quote_only", "no_context", "placeholder_supply"] as const;
/** Why there is no deployer: details not read yet; none given for the token; read and naming no deployer. */
export const SPOT_DEPLOYER_REASONS = ["details_unread", "no_details", "no_deployer"] as const;

/**
 * One token. `pairs` counts those it is in, as base or quote; `basePairs` those it is the base of. The holder facts are
 * those of the token's list when one was read lately, all null otherwise: `holderShare` is the largest holder's balance
 * over the balances held by all holders, `heldOutside` what the others hold, `holderListAt` when the list was made.
 */
const tokenRowSchema = z.object({
  index: count,
  tokenId: z.string(),
  name: z.string(),
  fullName: z.nullable(z.string()),
  pairs: count,
  basePairs: count,
  volume24h: nullableNumber,
  volumeReason: z.nullable(z.enum(SPOT_TOKEN_VOLUME_REASONS)),
  price: nullableNumber,
  priceReason: z.nullable(z.enum(SPOT_TOKEN_PRICE_REASONS)),
  supply: nullableNumber,
  supplyReason: z.nullable(z.enum(SPOT_TOKEN_SUPPLY_REASONS)),
  marketCap: nullableNumber,
  capReason: z.nullable(z.enum(SPOT_CAP_REASONS)),
  /** Given while the token is under 60 days old. */
  ageDays: z.nullable(count),
  bridged: z.nullable(z.boolean()),
  deployer: z.nullable(z.string()),
  deployedAt: z.nullable(time),
  deployerReason: z.nullable(z.enum(SPOT_DEPLOYER_REASONS)),
  holderAddress: z.nullable(z.string()),
  holderShare: nullableNumber,
  holderIsSystem: z.nullable(z.boolean()),
  heldOutside: nullableNumber,
  systemHeld: nullableNumber,
  holderListAt: z.nullable(time),
});
export type SpotTokensRow = z.infer<typeof tokenRowSchema>;

/** `tokens`: every listed token, the most traded first, then those without a volume. */
export const spotTokensListSchema = z.object({ rows: z.array(tokenRowSchema) });
export type SpotTokensList = z.infer<typeof spotTokensListSchema>;

/**
 * `glance`: the ribbon, the counts no other block holds. `holderLists` is null while the holder checks are switched off;
 * `bridged` and `deployers` while no token's details are read, and `unread` above 0 makes them floors.
 */
export const spotTokensGlanceSchema = z.object({
  tokens: z.object({ total: count, withPair: count }),
  base: z.object({ total: count, traded: count }),
  holderLists: z.nullable(z.object({ read: count, overHalf: count, oldestAt: z.nullable(time), newestAt: z.nullable(time) })),
  bridged: z.nullable(z.object({ tokens: count, baseTokens: count, knownDeployers: count })),
  deployers: z.nullable(z.object({ addresses: count, oneToken: count, tokens: count, withoutDetails: count, unread: count })),
});
export type SpotTokensGlance = z.infer<typeof spotTokensGlanceSchema>;

/** `bridged`: the bridged assets together; their rows are those of `tokens` with `bridged` true. */
export const spotTokensBridgedSchema = z.object({
  /** False on a cold start: no bridged figure and no share of the deployers is shown. See `bridgedSchema`. */
  figuresReady: z.optional(z.boolean()),
  volume24h: z.number(),
  share: nullableNumber,
  /** The smallest and the largest share of the largest holder over the lists read; null without one. */
  holderShare: z.nullable(z.object({ lists: count, min: z.number(), max: z.number() })),
  deployers: z.array(z.object({ address: z.string(), name: z.string(), tokens: count, baseTokens: count })),
});
export type SpotTokensBridged = z.infer<typeof spotTokensBridgedSchema>;

const deployerRowSchema = z.object({
  address: z.string(),
  /** Given for a known bridge deployer only. */
  name: z.nullable(z.string()),
  tokens: count,
  baseTokens: count,
  volume24h: z.number(),
  lastLaunchAt: z.nullable(time),
});
export type SpotDeployerRow = z.infer<typeof deployerRowSchema>;

/** `deployers`: the ten addresses that deployed the most tokens; `topShare` of the tokens with a deployer. */
export const spotTokensDeployersSchema = z.object({ rows: z.array(deployerRowSchema), topShare: nullableNumber });
export type SpotTokensDeployers = z.infer<typeof spotTokensDeployersSchema>;

/** What a market cap stands on: a holder list read, or the reason there is none. */
export const SPOT_SUPPLY_BASES = ["verified", ...SPOT_CAP_REASONS] as const;
export type SpotSupplyBasis = (typeof SPOT_SUPPLY_BASES)[number];

const basisRowSchema = z.object({ basis: z.enum(SPOT_SUPPLY_BASES), tokens: count, volume24h: z.number(), share: nullableNumber });
export type SpotBasisRow = z.infer<typeof basisRowSchema>;

/**
 * `basis`: the base tokens by what their market cap stands on, `verified` first, then the reasons in the order of the
 * rule; a basis without a token has no row. `rules` are the constants of the rule and of the holder lists read.
 */
export const spotTokensBasisSchema = z.object({
  rules: z.object({
    holderListMinVolumeUsd: z.number(),
    holderLists: count,
    oneHolderShare: z.number(),
    reserveSupplyGap: z.number(),
    newTokenDays: count,
  }),
  rows: z.array(basisRowSchema),
});
export type SpotTokensBasis = z.infer<typeof spotTokensBasisSchema>;

export const SPOT_TOKENS_BLOCK_SCHEMAS = {
  glance: blockSchema(spotTokensGlanceSchema),
  tokens: blockSchema(spotTokensListSchema),
  bridged: blockSchema(spotTokensBridgedSchema),
  deployers: blockSchema(spotTokensDeployersSchema),
  basis: blockSchema(spotTokensBasisSchema),
} as const;

/** The part of the answer that must be right for it to be read at all. */
export const spotTokensEnvelopeSchema = z.object({ asOf: time });

/** What `parseSpotTokens` hands the page. */
export interface SpotTokensAnswer {
  /** When the answer was built. */
  asOf: number;
  glance: Block<SpotTokensGlance>;
  tokens: Block<SpotTokensList>;
  bridged: Block<SpotTokensBridged>;
  deployers: Block<SpotTokensDeployers>;
  basis: Block<SpotTokensBasis>;
}
