import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of `GET /hip4/overview`: the front's own copy of the backend schemas (`src/contracts/hip4/*.ts` in the API
 * repo). `scripts/check-hip4-contract.mjs` parses the recorded answers with it.
 *
 * Units: a volume is in CONTRACTS (never dollars); collateral is USDC and its method is ours (Hyperliquid does not publish
 * it); shares are fractions (0.629 = 62.9 %); times are epoch milliseconds. A figure that cannot be known is `null`, never
 * 0; a true 0 (an untraded market, nothing awaiting settlement) stays 0. Every block is `{ status, readAt, source,
 * reasons, data }` as in the Perpetuals Overview.
 *
 * The answer also carries the blocks `activity`, `moves` and `latestSettled`: the back does not build them yet (they are
 * always `unavailable`, reasons `HIP4_ACTIVITY_NOT_BUILT`, `HIP4_MOVES_NOT_BUILT`, `HIP4_LATEST_SETTLED_NOT_BUILT`), the
 * page draws nothing for them, and the contract script fails the day one of them carries data, so this copy is updated
 * with the panel.
 */

export type { Block };

const nullableNumber = z.nullable(z.number());
const count = z.int();

/** What a market is about, from the name of its template; `other` is a template this version does not know. */
export const HIP4_CATEGORIES = ["sports", "price", "economy", "recurring", "other"] as const;
export type Hip4Category = (typeof HIP4_CATEGORIES)[number];

/** The key of the description a closing time was read from. For a match, `scheduledStart` is the start of the match. */
export const HIP4_CLOSE_KEYS = ["time", "scheduledStart", "scheduledDecision", "expiry", "decisionDeadline"] as const;
export type Hip4CloseKey = (typeof HIP4_CLOSE_KEYS)[number];

/** When each input of the figures was read: the list, the contexts (contracts, collateral) and the template registry (titles). */
export const asOfSchema = z.object({ marketsAt: z.nullable(count), contextsAt: z.nullable(count), templatesAt: z.nullable(count) });
export type Hip4AsOf = z.infer<typeof asOfSchema>;

/** `glance`: the ribbon. All of it comes from one reading of the list and of the contexts. */
export const glanceSchema = z.object({
  marketsOpen: z.object({ total: count, questions: count, isolated: count }),
  outcomesOpen: count,
  /** Contracts in 24 h over the markets that have a context; null when none has. */
  contracts24h: nullableNumber,
  /** USDC locked by our own method; `value` is null when the contexts are missing. */
  collateralUsdc: z.object({ value: nullableNumber, method: z.literal("ours") }),
  /** Markets closing within 1 h, 24 h and 7 d (each window contains the one before), after 7 d, and with no closing time. */
  closes: z.object({ h1: count, h24: count, d7: count, later: count, noKey: count }),
  /** Markets whose closing time has passed and that Hyperliquid still lists. A true 0 is a fact. */
  awaiting: count,
  /** The ten markets with the most contracts, over all contracts; null when the contracts are unknown or 0. */
  top10Share: nullableNumber,
});
export type Hip4Glance = z.infer<typeof glanceSchema>;

/** One market of a list: a question, or an isolated outcome. `title` is third-party DATA: shown verbatim, never inside a sentence of ours. */
export const marketRowShape = {
  kind: z.enum(["question", "outcome"]),
  /** A question's id or an isolated outcome's id: two namespaces, `kind` says which. */
  id: count,
  title: z.string(),
  category: z.enum(HIP4_CATEGORIES),
  /** The registry name of the deployer, or `protocol`. */
  deployer: z.string(),
  /** Outcomes the market holds, the fallback of a question included. */
  outcomeCount: count,
  contracts24h: nullableNumber,
  collateralUsdc: nullableNumber,
  closesAt: z.nullable(count),
  closesKey: z.nullable(z.enum(HIP4_CLOSE_KEYS)),
  feeScale: nullableNumber,
  /** `awaiting`: the closing time has passed and Hyperliquid still lists the market. */
  status: z.enum(["live", "awaiting"]),
};
export const marketRowSchema = z.object(marketRowShape);
export type Hip4MarketRow = z.infer<typeof marketRowSchema>;

/** `mostTraded`: two lists of ten, each sorted by one named measure. */
export const mostTradedSchema = z.object({ byContracts: z.array(marketRowSchema), byCollateral: z.array(marketRowSchema) });
export type Hip4MostTraded = z.infer<typeof mostTradedSchema>;

/** The fee scales written on a set of open outcomes: the range, how many write 1.0 and how many write none. */
export const feeScaleSummarySchema = z.object({ min: nullableNumber, max: nullableNumber, atOne: count, absent: count });
export type Hip4FeeScaleSummary = z.infer<typeof feeScaleSummarySchema>;

/** The sums of a group of open markets: of a category or of a deployer. */
export const groupSums = {
  marketsOpen: count,
  outcomesOpen: count,
  contracts24h: nullableNumber,
  shareOfContracts: nullableNumber,
};

export const categoryRowSchema = z.object({ category: z.enum(HIP4_CATEGORIES), ...groupSums });
export type Hip4CategoryRow = z.infer<typeof categoryRowSchema>;
export const byCategorySchema = z.object({ rows: z.array(categoryRowSchema) });
export type Hip4ByCategory = z.infer<typeof byCategorySchema>;

export const deployerRowSchema = z.object({
  deployer: z.string(),
  /** False for `protocol` (the protocol's own recurring markets) and for a name the registry does not list. */
  inRegistry: z.boolean(),
  ...groupSums,
  /** The fee scales of the deployer's open outcomes; null for a registry entry with no open outcome. */
  feeScale: z.nullable(feeScaleSummarySchema),
});
export type Hip4DeployerRow = z.infer<typeof deployerRowSchema>;
export const byDeployerSchema = z.object({ rows: z.array(deployerRowSchema) });
export type Hip4ByDeployer = z.infer<typeof byDeployerSchema>;

/** `closingSoon`: the next closings, the nearest first. */
export const closingSoonSchema = z.object({ rows: z.array(marketRowSchema) });
export type Hip4ClosingSoon = z.infer<typeof closingSoonSchema>;

/** The blocks of the answer the page reads, with their schema: the contract check walks it. */
export const HIP4_OVERVIEW_BLOCK_SCHEMAS = {
  glance: blockSchema(glanceSchema),
  mostTraded: blockSchema(mostTradedSchema),
  byCategory: blockSchema(byCategorySchema),
  byDeployer: blockSchema(byDeployerSchema),
  closingSoon: blockSchema(closingSoonSchema),
} as const;

/** The blocks of the answer the back does not build yet: always `unavailable`, never read by the page. */
export const HIP4_NOT_BUILT_BLOCKS = {
  activity: "HIP4_ACTIVITY_NOT_BUILT",
  moves: "HIP4_MOVES_NOT_BUILT",
  latestSettled: "HIP4_LATEST_SETTLED_NOT_BUILT",
} as const;

/** The part of the answer that must be right for it to be read at all. */
export const hip4OverviewEnvelopeSchema = z.object({ asOf: asOfSchema });

/** What `parseHip4Overview` hands the page. */
export interface Hip4Overview {
  asOf: Hip4AsOf;
  glance: Block<Hip4Glance>;
  mostTraded: Block<Hip4MostTraded>;
  byCategory: Block<Hip4ByCategory>;
  byDeployer: Block<Hip4ByDeployer>;
  closingSoon: Block<Hip4ClosingSoon>;
}

/** The reasons a block can carry that the page words. Any other code is shown as "not read" without being worded. */
export const HIP4_REASON = {
  contextsNoCopy: "HIP4_CONTEXTS_NO_COPY",
  contextsStale: "HIP4_CONTEXTS_STALE",
  contextsPartial: "HIP4_CONTEXTS_PARTIAL",
  templatesNoCopy: "HIP4_TEMPLATES_NO_COPY",
  marketsStale: "HIP4_MARKETS_STALE",
  delegationsNotInCopy: "HIP4_DELEGATIONS_NOT_IN_COPY",
  feesNotBuilt: "HIP4_FEES_NOT_BUILT",
  feeScaleAbsent: "HIP4_FEE_SCALE_ABSENT",
  notARegistryEntry: "HIP4_NOT_A_REGISTRY_ENTRY",
  noTradeSeen: "HIP4_NO_TRADE_SEEN",
  fillsFeedOff: "HIP4_FILLS_FEED_OFF",
} as const;
