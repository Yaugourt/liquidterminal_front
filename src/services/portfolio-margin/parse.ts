import type * as z from "@/lib/zod-mini";
import { accountsPageSchema, historySchema, PM_OVERVIEW_BLOCK_SCHEMAS, pmOverviewEnvelopeSchema, type Block, type PmAccountsPage, type PmHistory, type PmOverview } from "./types";

/** Reason given to a block whose data does not fit the contract: the panel reads it as an unavailable block, the others are not touched. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

/**
 * Reads the `data` of a `GET /portfolio-margin/overview` answer. The envelope (`asOf`) must be right or this throws; each
 * block is checked on its own, and a block that does not fit the contract becomes an unavailable one (reason
 * `CONTRACT_MISMATCH`) instead of failing the whole page. The block the back does not fill is not read.
 */
export function parsePmOverview(raw: unknown): PmOverview {
  const envelope = pmOverviewEnvelopeSchema.parse(raw);
  const blocks = (raw ?? {}) as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = PM_OVERVIEW_BLOCK_SCHEMAS;
  return { asOf: envelope.asOf, glance: read(s.glance, "glance"), reserves: read(s.reserves, "reserves"), accounts: read(s.accounts, "accounts"), stress: read(s.stress, "stress") };
}

/** Reads the `data` of a `GET /portfolio-margin/accounts` answer; throws when it does not fit. */
export const parsePmAccountsPage = (raw: unknown): PmAccountsPage => accountsPageSchema.parse(raw);

/** Reads the `data` of a `GET /portfolio-margin/history` answer; throws when it does not fit. */
export const parsePmHistory = (raw: unknown): PmHistory => historySchema.parse(raw);
