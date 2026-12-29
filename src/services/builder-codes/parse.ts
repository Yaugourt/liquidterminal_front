import type * as z from "@/lib/zod-mini";
import { BUILDER_CODES_TRENDS_BLOCK_SCHEMAS, builderCodesTrendsEnvelopeSchema, type BuilderCodesTrends, BUILDER_CODES_BUILDER_BLOCK_SCHEMAS, BUILDER_CODES_BUILDERS_BLOCK_SCHEMAS, builderCodesBuilderEnvelopeSchema, type BuilderCodesBuilder, BUILDER_CODES_OVERVIEW_BLOCK_SCHEMAS, builderCodesBuildersEnvelopeSchema, builderCodesOverviewEnvelopeSchema, type Block, type BuilderCodesBuilders, type BuilderCodesOverview } from "./types";

/** Reason given to a block whose data does not fit the contract: the panel reads it as an unavailable block, the others are not touched. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

function blockReader(raw: unknown) {
  const blocks = (raw ?? {}) as Record<string, unknown>;
  return <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
}

/**
 * Reads the `data` of a `GET /builder-codes/overview` answer. The envelope (`asOf`) must be right or this throws; each
 * block is checked on its own, and a block that does not fit becomes an unavailable one (reason `CONTRACT_MISMATCH`).
 */
export function parseBuilderCodesOverview(raw: unknown): BuilderCodesOverview {
  const envelope = builderCodesOverviewEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = BUILDER_CODES_OVERVIEW_BLOCK_SCHEMAS;
  return {
    ...envelope,
    activity: read(s.activity, "activity"),
    windows: read(s.windows, "windows"),
    topBuilders: read(s.topBuilders, "topBuilders"),
    concentration: read(s.concentration, "concentration"),
    feeSplit: read(s.feeSplit, "feeSplit"),
  };
}

/** Reads the `data` of a `GET /builder-codes/builders` answer, block by block like the Overview. */
export function parseBuilderCodesBuilders(raw: unknown): BuilderCodesBuilders {
  const envelope = builderCodesBuildersEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = BUILDER_CODES_BUILDERS_BLOCK_SCHEMAS;
  return { ...envelope, ranking: read(s.ranking, "ranking"), names: read(s.names, "names") };
}

/** Reads the `data` of a `GET /builder-codes/builders/:address` answer, block by block. */
export function parseBuilderCodesBuilder(raw: unknown): BuilderCodesBuilder {
  const envelope = builderCodesBuilderEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = BUILDER_CODES_BUILDER_BLOCK_SCHEMAS;
  return { ...envelope, profile: read(s.profile, "profile"), markets: read(s.markets, "markets"), users: read(s.users, "users"), history: read(s.history, "history") };
}

/** Reads the `data` of a `GET /builder-codes/trends` answer, block by block like the Overview. */
export function parseBuilderCodesTrends(raw: unknown): BuilderCodesTrends {
  const envelope = builderCodesTrendsEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = BUILDER_CODES_TRENDS_BLOCK_SCHEMAS;
  return {
    ...envelope,
    coverage: read(s.coverage, "coverage"),
    fees: read(s.fees, "fees"),
    pairs: read(s.pairs, "pairs"),
    active: read(s.active, "active"),
    concentration: read(s.concentration, "concentration"),
    rates: read(s.rates, "rates"),
    weeks: read(s.weeks, "weeks"),
    recent: read(s.recent, "recent"),
  };
}
