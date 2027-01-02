import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { asOfSchema, feeScaleSummarySchema, groupSums, type Hip4AsOf } from "./types";

/**
 * Contract of `GET /hip4/deployers`: the front's own copy of the backend schemas (`src/contracts/hip4/deployers.ts` in the
 * API repo). `scripts/check-hip4-contract.mjs` parses the recorded answers with it.
 *
 * A deployer is the name Hyperliquid's registry gives it and, for a registry entry, its address. `protocol` is the owner of
 * the markets that have no deployer: it has a row, it is not a registry entry, so it has no address and no delegation.
 * Units are those of the Overview (contracts, never dollars; collateral in USDC by our own method; shares as fractions).
 *
 * The answer also carries the block `held` (the results each deployer's markets have held): the back does not build it yet,
 * the page draws nothing for it, and the contract script fails the day it carries data. The same holds for the amounts of
 * the fees block, which are all null until the back reads the fills.
 */

/** The owner of the markets that have no deployer. */
export const HIP4_PROTOCOL = "protocol";

const nullableNumber = z.nullable(z.number());
const count = z.int();

/** Why a field of a row is null, by field name, as the codes of `HIP4_REASON`. */
export const nullBecauseSchema = z.record(z.string(), z.string());

/** `glance`: the figures of the ribbon. */
export const deployersGlanceSchema = z.object({
  registry: z.object({ entries: count, withOpenMarkets: count, withoutOpenMarkets: count }),
  marketsOpen: z.object({ total: count, byDeployers: count, byProtocol: count }),
  outcomesOpen: z.object({ total: count, byProtocol: count }),
  contracts24h: nullableNumber,
  collateralUsdc: z.object({ value: nullableNumber, method: z.literal("ours") }),
  /** Distinct delegated addresses; null when the delegations of a registry entry are not known. */
  delegatedAddresses: z.nullable(z.object({ distinct: count, sharedAcrossDeployers: count, equalToADeployerAddress: count })),
});
export type Hip4DeployersGlance = z.infer<typeof deployersGlanceSchema>;

/** One row of `table`: a registry entry, then `protocol`, then any name that markets carry and the registry does not list. */
export const deployerTableRowSchema = z.object({
  deployer: z.string(),
  inRegistry: z.boolean(),
  address: z.nullable(z.string()),
  ...groupSums,
  collateralUsdc: nullableNumber,
  /** Null when the deployer has no open outcome. */
  feeScale: z.nullable(feeScaleSummarySchema),
  /** Distinct addresses it delegated a permission to, and those holding every one of the five permissions; null when not known. */
  delegates: z.nullable(count),
  delegatesAll: z.nullable(count),
  nullBecause: nullBecauseSchema,
});
export type Hip4DeployerTableRow = z.infer<typeof deployerTableRowSchema>;
export const deployersTableSchema = z.object({ rows: z.array(deployerTableRowSchema) });
export type Hip4DeployersTable = z.infer<typeof deployersTableSchema>;

/** One measure split by deployer. */
export const shareMeasureSchema = z.object({
  total: nullableNumber,
  parts: z.array(z.object({ deployer: z.string(), value: nullableNumber, share: nullableNumber })),
  largest: z.nullable(z.object({ deployer: z.string(), share: z.number() })),
});
export type Hip4ShareMeasure = z.infer<typeof shareMeasureSchema>;
export const deployersSharesSchema = z.object({ markets: shareMeasureSchema, outcomes: shareMeasureSchema, contracts24h: shareMeasureSchema, collateralUsdc: shareMeasureSchema });
export type Hip4DeployersShares = z.infer<typeof deployersSharesSchema>;

/** One registry entry's delegations: who holds each permission; `holders` is null when they are not known. */
export const delegationsRowSchema = z.object({
  deployer: z.string(),
  address: z.string(),
  holders: z.nullable(z.record(z.string(), z.array(z.string()))),
  distinct: z.nullable(count),
  holdingAll: z.nullable(count),
});
export type Hip4DelegationsRow = z.infer<typeof delegationsRowSchema>;
export const deployersDelegationsSchema = z.object({
  /** The permissions as Hyperliquid names them: the five known ones, then any other the registry lists. */
  permissions: z.array(z.string()),
  rows: z.array(delegationsRowSchema),
});
export type Hip4DeployersDelegations = z.infer<typeof deployersDelegationsSchema>;

/** One scale really written on open outcomes. The split of a fee it gives is in the answer and is not drawn. */
export const feeRungSchema = z.object({ scale: z.number(), outcomes: count, markets: count, userPaysMultiple: z.number(), deployerShare: z.number() });
export type Hip4FeeRung = z.infer<typeof feeRungSchema>;

/** One deployer of the fees block: the scales of its open outcomes and the amounts, null until the fills are read. */
export const deployerFeesRowSchema = z.object({
  deployer: z.string(),
  inRegistry: z.boolean(),
  scale: z.nullable(feeScaleSummarySchema),
  feesPaidUsdc: nullableNumber,
  deployerEstimateUsdc: nullableNumber,
  fillsCounted: z.nullable(count),
  nullBecause: nullBecauseSchema,
});
export type Hip4DeployerFeesRow = z.infer<typeof deployerFeesRowSchema>;
export const deployersFeesSchema = z.object({
  /** One rung per scale written, the lowest first. */
  ladder: z.array(feeRungSchema),
  notWritten: z.object({ outcomes: count, markets: count }),
  rows: z.array(deployerFeesRowSchema),
});
export type Hip4DeployersFees = z.infer<typeof deployersFeesSchema>;

/** The blocks of the answer the page reads, with their schema: the parser and the contract check walk it. */
export const HIP4_DEPLOYERS_BLOCK_SCHEMAS = {
  glance: blockSchema(deployersGlanceSchema),
  table: blockSchema(deployersTableSchema),
  shares: blockSchema(deployersSharesSchema),
  delegations: blockSchema(deployersDelegationsSchema),
  fees: blockSchema(deployersFeesSchema),
} as const;

/** The block the back does not build yet: always `unavailable`, never read by the page. */
export const HIP4_DEPLOYERS_NOT_BUILT_BLOCKS = { held: "HIP4_SETTLEMENTS_NOT_BUILT" } as const;

/** The part of the answer that must be right for it to be read at all. */
export const hip4DeployersEnvelopeSchema = z.object({ asOf: asOfSchema });

/** What `parseHip4Deployers` hands the page. */
export interface Hip4Deployers {
  asOf: Hip4AsOf;
  glance: Block<Hip4DeployersGlance>;
  table: Block<Hip4DeployersTable>;
  shares: Block<Hip4DeployersShares>;
  delegations: Block<Hip4DeployersDelegations>;
  fees: Block<Hip4DeployersFees>;
}
