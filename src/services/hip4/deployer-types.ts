import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { feeRungSchema, nullBecauseSchema } from "./deployers-types";
import { asOfSchema, feeScaleSummarySchema, groupSums, marketRowShape, type Hip4AsOf } from "./types";

/**
 * Contract of `GET /hip4/deployers/:venue`, the page of one deployer: the front's own copy of the backend schemas
 * (`src/contracts/hip4/deployer.ts` and `price.ts` in the API repo). `scripts/check-hip4-contract.mjs` parses the recorded
 * answers with it. Units and the meaning of absence are those of the Deployers tab: a deployer with no open market answers
 * with real zeros, `protocol` with a null address and no delegation.
 *
 * The answer also carries the block `settlements` (the results the deployer's markets have held): the back does not build
 * it yet, the page draws nothing for it, and the contract script fails the day it carries data.
 */

const nullableNumber = z.nullable(z.number());
const count = z.int();

/**
 * The price of one market: the last trade seen, of the outcome `outcomeId`. It is what somebody paid, not a probability.
 * `kind` and `reason` are read as free text: a later unit of the back adds another kind of price, which the page then
 * leaves out instead of losing the whole list of markets.
 */
export const marketPriceSchema = z.object({
  /** 0 to 1, exclusive; null with a `reason`. */
  value: nullableNumber,
  /** `last`: the price of the last trade. Null with `value`. */
  kind: z.nullable(z.string()),
  /** When that trade happened, epoch ms. */
  at: z.nullable(count),
  outcomeId: count,
  /** The priced outcome's name within its question; null when the outcome is the market. */
  outcomeName: z.nullable(z.string()),
  /** True when the trade was on the No side: the value is one minus its price. */
  complement: z.boolean(),
  reason: z.nullable(z.string()),
});
export type Hip4MarketPrice = z.infer<typeof marketPriceSchema>;

/** `head`: the identity and the ribbon of the page, each figure with its share of the section. */
export const deployerHeadSchema = z.object({
  /** The name in the registry's spelling, or `protocol`. */
  deployer: z.string(),
  inRegistry: z.boolean(),
  address: z.nullable(z.string()),
  ...groupSums,
  questions: count,
  isolated: count,
  collateralUsdc: nullableNumber,
  shares: z.object({ markets: nullableNumber, outcomes: nullableNumber, contracts24h: nullableNumber, collateralUsdc: nullableNumber }),
  /** Null when the deployer has no open outcome. */
  feeScale: z.nullable(feeScaleSummarySchema),
  delegates: z.nullable(count),
  delegatesAll: z.nullable(count),
  nullBecause: nullBecauseSchema,
});
export type Hip4DeployerHead = z.infer<typeof deployerHeadSchema>;

export const deployerMarketSchema = z.object({ ...marketRowShape, price: marketPriceSchema });
export type Hip4DeployerMarket = z.infer<typeof deployerMarketSchema>;
/** `markets`: the deployer's open markets, the ones with the most contracts first; `rows` holds at most `bound` of the `total`. */
export const deployerMarketsSchema = z.object({ total: count, bound: count, rows: z.array(deployerMarketSchema) });
export type Hip4DeployerMarkets = z.infer<typeof deployerMarketsSchema>;

/** `delegations`: one row per address the deployer delegated to, and the same facts as one list per permission. */
export const deployerDelegationsSchema = z.object({
  /** The permissions as Hyperliquid names them: the five known ones, then any other the deployer lists. */
  permissions: z.array(z.string()),
  addresses: z.array(z.object({ address: z.string(), permissions: z.record(z.string(), z.boolean()) })),
  byPermission: z.array(z.object({ permission: z.string(), holders: z.array(z.string()) })),
});
export type Hip4DeployerDelegations = z.infer<typeof deployerDelegationsSchema>;

/** `fees`: the scales written on the deployer's open outcomes; the amounts are null until the back reads the fills. */
export const deployerFeesSchema = z.object({
  ladder: z.array(feeRungSchema),
  notWritten: z.object({ outcomes: count, markets: count }),
  scale: z.nullable(feeScaleSummarySchema),
  feesPaidUsdc: nullableNumber,
  deployerEstimateUsdc: nullableNumber,
  fillsCounted: z.nullable(count),
  nullBecause: nullBecauseSchema,
});
export type Hip4DeployerFees = z.infer<typeof deployerFeesSchema>;

/** The blocks of the answer the page reads, with their schema: the parser and the contract check walk it. */
export const HIP4_DEPLOYER_BLOCK_SCHEMAS = {
  head: blockSchema(deployerHeadSchema),
  markets: blockSchema(deployerMarketsSchema),
  delegations: blockSchema(deployerDelegationsSchema),
  fees: blockSchema(deployerFeesSchema),
} as const;

/** The block the back does not build yet: always `unavailable`, never read by the page. */
export const HIP4_DEPLOYER_NOT_BUILT_BLOCKS = { settlements: "HIP4_SETTLEMENTS_NOT_BUILT" } as const;

/** The part of the answer that must be right for it to be read at all. */
export const hip4DeployerEnvelopeSchema = z.object({ deployer: z.string(), asOf: asOfSchema });

/** What `parseHip4Deployer` hands the page. */
export interface Hip4DeployerPage {
  /** The name in the registry's spelling, whatever case the address used. */
  deployer: string;
  asOf: Hip4AsOf;
  head: Block<Hip4DeployerHead>;
  markets: Block<Hip4DeployerMarkets>;
  delegations: Block<Hip4DeployerDelegations>;
  fees: Block<Hip4DeployerFees>;
}

/**
 * The outcome of one read. A name Hyperliquid's registry does not list (404) and a text that cannot be a name (400) are
 * answers, not failures: the page says so and offers the way back.
 */
export type Hip4DeployerRead = { known: true; page: Hip4DeployerPage } | { known: false; why: "unknown" | "not-a-name" };
