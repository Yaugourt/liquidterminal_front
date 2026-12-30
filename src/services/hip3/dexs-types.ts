import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { byDexRowSchema, registrationsByMonthSchema, type Hip3RegistrationsByMonth } from "./types";

/**
 * Contract of `GET /hip3/dexs` (the DEXs tab): the front's own copy of `src/contracts/hip3/dexs.ts` in the API repo.
 * `scripts/check-hip3-contract.mjs` parses the recorded answers with it.
 *
 * Units: dollars `...Usd`, HYPE `...Hype`, shares as fractions (0.978 is 97.8 %), `usedPct` in percent (39.03 is 39.03 %),
 * times epoch milliseconds. A figure that cannot be known is `null`, never 0; a true 0 (a halted DEX has no volume) stays 0.
 * A role (`deployer`, `feeRecipient`, `oracleUpdater`) that is `null` is held by nobody. Every block is
 * `{ status, readAt, source, reasons, data }` as in the Overview.
 */

const nullableNumber = z.nullable(z.number());
const count = z.int();

/** A market near its own open interest cap. `usedPct` is its open interest over its cap, in percent. */
export const capMarketSchema = z.object({ market: z.string(), oiUsd: nullableNumber, capUsd: z.number(), usedPct: z.number() });
export type Hip3CapMarket = z.infer<typeof capMarketSchema>;

/** The open interest cap of a whole DEX. `usedPct` and `roomUsd` are null when the cap is 0. */
export const dexCapSchema = z.object({ totalUsd: z.number(), usedPct: nullableNumber, roomUsd: nullableNumber });
export type Hip3DexCap = z.infer<typeof dexCapSchema>;

/** A permission of a sub-deployer and the addresses it was given to. */
export const subDeployerSchema = z.object({ permission: z.string(), addresses: z.array(z.string()) });
export type Hip3SubDeployer = z.infer<typeof subDeployerSchema>;

/** A deployer's delegated stake as read at `readAt`; `stale` says that time is past the registry's limit. */
export const stakeSchema = z.object({ delegatedHype: z.number(), pendingWithdrawalHype: z.number(), nPendingWithdrawals: count, readAt: count, stale: z.boolean() });
export type Hip3Stake = z.infer<typeof stakeSchema>;

const { dex, fullName, status, collateral, markets, volumeUsd, oiUsd, volumeShare, oiShare, volumeRank, oiRank, growth, feeScale } = byDexRowSchema.shape;

/** One DEX of the registry table, active or halted. */
export const dexRowSchema = z.object({
  dex,
  fullName,
  status,
  collateral,
  markets,
  volumeUsd,
  oiUsd,
  volumeShare,
  oiShare,
  volumeRank,
  oiRank,
  growth,
  feeScale,
  feesUsd: nullableNumber,
  trades: nullableNumber,
  /** Null while the ceilings are off or the copy has none for this DEX. */
  cap: z.nullable(dexCapSchema),
  fullestMarket: z.nullable(capMarketSchema),
  marketsOverHalf: z.nullable(count),
  marketsWithCap: z.nullable(count),
  deployer: z.nullable(z.string()),
  feeRecipient: z.nullable(z.string()),
  oracleUpdater: z.nullable(z.string()),
  subDeployers: z.nullable(z.array(subDeployerSchema)),
  /** The delegated stake of the DEX's deployer; two DEXs of one deployer show the same figure. Null when not read. */
  stakeHype: nullableNumber,
  netDepositUsd: nullableNumber,
  /** The creation of the DEX (its first registration that carries a schema); null for the DEXs whose feed rows have none. */
  createdAt: z.nullable(count),
  /** The first successful registration of any market on the DEX: the date the tab calls "Since". */
  firstRegisteredAt: z.nullable(count),
  registrations: z.nullable(z.object({ registered: count, failed: count })),
});
export type Hip3DexRow = z.infer<typeof dexRowSchema>;

export const dexRegistrySchema = z.object({ rows: z.array(dexRowSchema) });
export type Hip3DexRegistry = z.infer<typeof dexRegistrySchema>;

/** `ribbon`: the headline cells of the tab. */
export const dexsRibbonSchema = z.object({
  dexes: z.object({ active: count, halted: count }),
  markets: z.object({ listed: count, live: count, halted: count }),
  /** Growth-mode markets over the live markets the metas copy lists; null without it. */
  growthShare: nullableNumber,
  /** Distinct deployer addresses; null without the roles. */
  deployersDistinct: z.nullable(count),
  /** Delegated HYPE over the distinct deployers (one address counted once); null when no deployer's stake was read. */
  stakeHype: nullableNumber,
  deployersWithStake: z.nullable(count),
  /** The two DEXs that use most of their own cap, the fullest first; null while the ceilings are off. */
  fullestCaps: z.nullable(z.array(z.object({ dex: z.string(), usedPct: z.number() }))),
});
export type Hip3DexsRibbon = z.infer<typeof dexsRibbonSchema>;

const growthGroupSchema = z.object({ markets: count, volumeUsd: z.number(), oiUsd: z.number() });
const growthFlowSchema = z.object({
  growth: growthGroupSchema,
  standard: growthGroupSchema,
  /** Live markets the metas copy does not list: in neither group. */
  unlisted: count,
  volumeShare: nullableNumber,
  oiShare: nullableNumber,
});
export type Hip3GrowthFlow = z.infer<typeof growthFlowSchema>;

/** `growth`: the growth-mode split of every DEX and of the active ones together. */
export const dexsGrowthSchema = z.object({
  total: growthFlowSchema,
  rows: z.array(z.object({ dex: z.string(), status, growth, feeScale, flow: z.nullable(growthFlowSchema) })),
});
export type Hip3DexsGrowth = z.infer<typeof dexsGrowthSchema>;

/** The roles an address can hold on a DEX. */
export const ROLES = ["deployer", "feeRecipient", "oracleUpdater", "subDeployer"] as const;
export type Hip3Role = (typeof ROLES)[number];

/** `addresses`: every address that serves two or more DEXs, in any role. */
export const dexsAddressesSchema = z.object({
  /** Distinct addresses of the whole registry, shared or not. */
  distinct: count,
  rows: z.array(
    z.object({
      address: z.string(),
      dexes: z.array(z.string()),
      roles: z.array(z.object({ dex: z.string(), role: z.enum(ROLES), permissions: z.array(z.string()) })),
    })
  ),
});
export type Hip3DexsAddresses = z.infer<typeof dexsAddressesSchema>;

/** `stake`: each deployer address once, the DEXs it deploys and its stake; `requiredHype` is the rule the page draws its line from. */
export const dexsStakeSchema = z.object({
  requiredHype: z.number(),
  rows: z.array(z.object({ address: z.string(), dexes: z.array(z.string()), stake: z.nullable(stakeSchema) })),
});
export type Hip3DexsStake = z.infer<typeof dexsStakeSchema>;

/** The names of the blocks of `GET /hip3/dexs`, with their schema: the contract check walks it. */
export const HIP3_DEXS_BLOCK_SCHEMAS = {
  ribbon: blockSchema(dexsRibbonSchema),
  registry: blockSchema(dexRegistrySchema),
  growth: blockSchema(dexsGrowthSchema),
  addresses: blockSchema(dexsAddressesSchema),
  stake: blockSchema(dexsStakeSchema),
} as const;

/** One live market of a DEX: rolling 24 h volume, open interest and its gap to the oracle (signed, basis points, null when a price is missing). */
export const liveMarketSchema = z.object({ market: z.string(), volumeUsd: nullableNumber, oiUsd: nullableNumber, gapBp: nullableNumber });
export type Hip3LiveMarket = z.infer<typeof liveMarketSchema>;

/** `liveMarkets`: every live market of every active DEX, the DEXs in the order of `registry`. A halted DEX has no entry. */
export const dexsLiveMarketsSchema = z.object({ dexes: z.array(z.object({ dex: z.string(), markets: z.array(liveMarketSchema) })) });
export type Hip3DexsLiveMarkets = z.infer<typeof dexsLiveMarketsSchema>;

/** The blocks an older back does not send: each is read only when the answer has it, and its panel is left out without it. */
export const HIP3_DEXS_OPTIONAL_BLOCK_SCHEMAS = {
  liveMarkets: blockSchema(dexsLiveMarketsSchema),
  registrationsByMonth: blockSchema(registrationsByMonthSchema),
} as const;

/** What `parseHip3Dexs` hands the page. */
export interface Hip3Dexs {
  updatedAt: number;
  seq: number | null;
  ribbon: Block<Hip3DexsRibbon>;
  registry: Block<Hip3DexRegistry>;
  growth: Block<Hip3DexsGrowth>;
  addresses: Block<Hip3DexsAddresses>;
  stake: Block<Hip3DexsStake>;
  liveMarkets?: Block<Hip3DexsLiveMarkets>;
  registrationsByMonth?: Block<Hip3RegistrationsByMonth>;
}

/** The part of the answer that must be right for it to be read at all. */
export const hip3DexsEnvelopeSchema = z.object({ updatedAt: count, seq: z.nullable(count) });
