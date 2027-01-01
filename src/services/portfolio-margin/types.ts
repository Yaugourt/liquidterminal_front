import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of the Portfolio margin routes (`GET /portfolio-margin/overview`, `/accounts`, `/history`): the front's own copy
 * of the backend schemas (`src/contracts/portfolio-margin/*.ts` in the API repo). `scripts/check-portfolio-margin-contract.mjs`
 * parses the recorded answers with it.
 *
 * Units: token amounts are in units of the token; dollars are estimates at the oracle price of the read (null when the
 * reserve gives no price); rates are per year, at the read, as fractions (0.05 = 5%); shares and utilization are
 * fractions; times are epoch milliseconds. A figure that cannot be known is `null`, never 0; a read 0 stays 0. Every block
 * is `{ status, readAt, source, reasons, data }` as in the Perpetuals Overview.
 *
 * The overview also carries `liquidations`: the back does not store the borrow liquidations yet, so it is always
 * `unavailable` (`PM_LIQUIDATIONS_NOT_STORED`), the page draws nothing for it, and the contract script fails the day it
 * carries data.
 */

export type { Block };

const count = z.int();
const nullableNumber = z.nullable(z.number());
const capPair = z.object({ global: z.number(), user: z.number() });

export const tokenAmountSchema = z.object({ token: count, name: z.string(), amount: z.number(), usd: nullableNumber });
export type PmTokenAmount = z.infer<typeof tokenAmountSchema>;

export const PM_ROLES = ["lent", "collateral"] as const;
export type PmRole = (typeof PM_ROLES)[number];

/** One reserve: its role follows its LTV (above 0: collateral; at 0: lent and borrowed). */
export const reserveRowSchema = z.object({
  token: count,
  name: z.string(),
  role: z.enum(PM_ROLES),
  ltv: z.number(),
  liquidationThreshold: nullableNumber,
  oraclePx: nullableNumber,
  supplied: z.number(),
  suppliedUsd: nullableNumber,
  borrowed: z.number(),
  borrowedUsd: nullableNumber,
  /** Null for collateral: nobody borrows it. */
  utilization: nullableNumber,
  borrowRate: nullableNumber,
  supplyRate: nullableNumber,
  freeLiquidity: nullableNumber,
  caps: z.nullable(z.object({ docName: z.string(), supply: z.nullable(capPair), borrow: z.nullable(capPair) })),
  capUsed: z.object({ supply: nullableNumber, borrow: nullableNumber }),
});
export type PmReserveRow = z.infer<typeof reserveRowSchema>;

export const reservesSchema = z.object({ rows: z.array(reserveRowSchema), capsSource: z.object({ page: z.string(), readAt: count }) });
export type PmReserves = z.infer<typeof reservesSchema>;

const partsSchema = z.array(z.object({ token: count, name: z.string(), usd: z.number() }));

/** The ribbon. Lent and collateral are two figures, never added together. */
export const glanceSchema = z.object({
  borrowed: z.object({ usd: nullableNumber, parts: partsSchema }),
  lent: z.object({ usd: nullableNumber, parts: partsSchema, borrowedShare: nullableNumber }),
  collateral: z.object({ usd: nullableNumber, parts: partsSchema }),
  accounts: z.nullable(z.object({ found: count, withDebt: count, coverage: nullableNumber })),
});
export type PmGlance = z.infer<typeof glanceSchema>;

export const accountRowSchema = z.object({
  address: z.string(),
  debtUsd: z.number(),
  borrows: z.array(tokenAmountSchema),
  collateral: z.array(tokenAmountSchema),
  collateralUsd: z.number(),
  lent: z.array(tokenAmountSchema),
  lentUsd: z.number(),
  /** Short perpetual positions on the coin of a token held as collateral; empty when there is none. */
  shorts: z.array(z.object({ coin: z.string(), size: z.number(), notionalUsd: z.number() })),
  /** Hyperliquid's portfolio margin ratio; null when it is not read for this account. */
  marginRatio: nullableNumber,
  ratioAt: z.nullable(count),
  readAt: count,
});
export type PmAccountRow = z.infer<typeof accountRowSchema>;

export const accountStatsSchema = z.object({
  found: count,
  withDebt: count,
  suppliers: count,
  debtUsd: z.number(),
  lentUsd: z.number(),
  coverage: nullableNumber,
  topShare: z.object({ of: count, share: nullableNumber }),
  medianDebtUsd: nullableNumber,
  checked: count,
  ratiosRead: count,
});
export type PmAccountStats = z.infer<typeof accountStatsSchema>;

export const accountsSchema = z.object({ stats: accountStatsSchema, borrowers: z.array(accountRowSchema), suppliers: z.array(accountRowSchema), pageSize: count });
export type PmAccounts = z.infer<typeof accountsSchema>;

/**
 * How far the price of HYPE must fall before each borrower found passes its liquidation line. An estimate the back makes
 * from the documentation's formula: only this price moves, everything else stays as read.
 */
export const stressSchema = z.object({
  /** The token whose price falls, and its oracle price at the read (a fall of 0). */
  token: z.string(),
  oraclePx: z.number(),
  /** An account is past its line when its estimated ratio is above this. */
  line: z.number(),
  /** The deepest fall followed, a fraction of the price. */
  maxFall: z.number(),
  /** The borrowers covered, their debt, and that debt over everything borrowed. */
  borrowers: count,
  debtUsd: z.number(),
  coverage: nullableNumber,
  /** The borrowers that pass within `maxFall`, the first to pass first; a `fall` of 0 is already past. */
  crossings: z.array(z.object({ address: z.string(), debtUsd: z.number(), fall: z.number() })),
});
export type PmStress = z.infer<typeof stressSchema>;

export const asOfSchema = z.object({ reservesAt: z.nullable(count), accountsAt: z.nullable(count), ratiosAt: z.nullable(count), capsReadAt: count });
export type PmAsOf = z.infer<typeof asOfSchema>;

export const PM_OVERVIEW_BLOCK_SCHEMAS = {
  glance: blockSchema(glanceSchema),
  reserves: blockSchema(reservesSchema),
  accounts: blockSchema(accountsSchema),
  stress: blockSchema(stressSchema),
} as const;

/** The block of the answer the back does not fill yet: always `unavailable`, never read by the page. */
export const PM_NOT_BUILT_BLOCKS = { liquidations: "PM_LIQUIDATIONS_NOT_STORED" } as const;

export const pmOverviewEnvelopeSchema = z.object({ asOf: asOfSchema });

export interface PmOverview {
  asOf: PmAsOf;
  glance: Block<PmGlance>;
  reserves: Block<PmReserves>;
  accounts: Block<PmAccounts>;
  stress: Block<PmStress>;
}

export const PM_VIEWS = ["borrowers", "suppliers"] as const;
export type PmView = (typeof PM_VIEWS)[number];

export const accountsPageSchema = z.object({
  asOf: asOfSchema,
  list: blockSchema(z.object({ view: z.enum(PM_VIEWS), page: count, pageSize: count, total: count, rows: z.array(accountRowSchema) })),
});
export type PmAccountsPage = z.infer<typeof accountsPageSchema>;

export const historyPointSchema = z.object({
  t: count,
  utilization: z.number(),
  borrowRate: z.number(),
  supplyRate: z.number(),
  supplied: z.number(),
  borrowed: z.number(),
  oraclePx: nullableNumber,
});
export type PmHistoryPoint = z.infer<typeof historyPointSchema>;

export const historySchema = z.object({
  token: count,
  name: z.string(),
  role: z.enum(PM_ROLES),
  history: blockSchema(
    z.object({
      points: z.array(historyPointSchema),
      caps: z.object({ supply: nullableNumber, borrow: nullableNumber }),
      kink: nullableNumber,
    }),
  ),
});
export type PmHistory = z.infer<typeof historySchema>;

/** The reasons the page words. Any other code is shown as "not read" without being worded. */
export const PM_REASON = {
  reservesStale: "PM_RESERVES_STALE",
  accountsNoCopy: "PM_ACCOUNTS_NO_COPY",
  accountsOff: "PM_ACCOUNTS_OFF",
  accountsStale: "PM_ACCOUNTS_STALE",
  ratioNoCopy: "PM_RATIO_NO_COPY",
  ratioStale: "PM_RATIO_STALE",
  historyStale: "PM_HISTORY_STALE",
} as const;
