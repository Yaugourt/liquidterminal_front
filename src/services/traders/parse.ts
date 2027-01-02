import type * as z from "@/lib/zod-mini";
import { TRADERS_EXPOSURE_BLOCK_SCHEMAS, type TradersExposure } from "./exposure-types";
import { TRADERS_DAYS_BLOCK_SCHEMAS, type TradersDays } from "./days-types";
import { TRADERS_DISTRIBUTION_BLOCK_SCHEMAS, type TradersDistribution } from "./distribution-types";
import { TRADERS_ACTIVITY_BLOCK_SCHEMAS, tradersActivityEnvelopeSchema, type TradersActivity } from "./activity-types";
import { TRADERS_LEADERBOARD_BLOCK_SCHEMAS, tradersLeaderboardEnvelopeSchema, type TradersLeaderboard } from "./leaderboard-types";
import { TRADERS_OVERVIEW_BLOCK_SCHEMAS, tradersOverviewEnvelopeSchema, type Block, type TradersOverview } from "./types";

/** Reason given to a block whose data does not fit the contract: the panel reads it as an unavailable block, the others are not touched. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

/**
 * Reads the `data` of a `GET /traders/overview` answer. The envelope (`asOf`) must be right or this throws; each block is
 * checked on its own, and a block that does not fit the contract becomes an unavailable one (reason `CONTRACT_MISMATCH`)
 * instead of failing the whole page.
 */
export function parseTradersOverview(raw: unknown): TradersOverview {
  const envelope = tradersOverviewEnvelopeSchema.parse(raw);
  const blocks = (raw ?? {}) as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = TRADERS_OVERVIEW_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    activeSeries: read(s.activeSeries, "activeSeries"),
    winners: read(s.winners, "winners"),
    accountSize: read(s.accountSize, "accountSize"),
    concentration: read(s.concentration, "concentration"),
    top5: read(s.top5, "top5"),
    liquidated: read(s.liquidated, "liquidated"),
    positions: read(s.positions, "positions"),
  };
}

/** Reads the `data` of a `GET /traders/leaderboard` answer, block by block, as `parseTradersOverview` does. */
export function parseTradersLeaderboard(raw: unknown): TradersLeaderboard {
  const envelope = tradersLeaderboardEnvelopeSchema.parse(raw);
  const blocks = (raw ?? {}) as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = TRADERS_LEADERBOARD_BLOCK_SCHEMAS;
  return { ...envelope, glance: read(s.glance, "glance"), table: read(s.table, "table"), staying: read(s.staying, "staying") };
}

/** Reads the `data` of a `GET /traders/activity` answer, block by block. */
export function parseTradersActivity(raw: unknown): TradersActivity {
  const envelope = tradersActivityEnvelopeSchema.parse(raw);
  const blocks = (raw ?? {}) as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = TRADERS_ACTIVITY_BLOCK_SCHEMAS;
  return { ...envelope, glance: read(s.glance, "glance"), series: read(s.series, "series"), weekday: read(s.weekday, "weekday"), mostActive: read(s.mostActive, "mostActive") };
}

/** Reads the `data` of a `GET /traders/distribution` answer, block by block (it has no envelope field of its own). */
export function parseTradersDistribution(raw: unknown): TradersDistribution {
  if (raw === null || typeof raw !== "object") throw new Error(CONTRACT_MISMATCH);
  const blocks = raw as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = TRADERS_DISTRIBUTION_BLOCK_SCHEMAS;
  return { glance: read(s.glance, "glance"), sizes: read(s.sizes, "sizes"), concentration: read(s.concentration, "concentration"), resultBySize: read(s.resultBySize, "resultBySize"), spread: read(s.spread, "spread") };
}

/** Reads the `data` of a `GET /traders/exposure` answer, block by block (it has no envelope field of its own). */
export function parseTradersExposure(raw: unknown): TradersExposure {
  if (raw === null || typeof raw !== "object") throw new Error(CONTRACT_MISMATCH);
  const blocks = raw as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = TRADERS_EXPOSURE_BLOCK_SCHEMAS;
  return {
    glance: read(s.glance, "glance"),
    leverage: read(s.leverage, "leverage"),
    margin: read(s.margin, "margin"),
    distance: read(s.distance, "distance"),
    positions: read(s.positions, "positions"),
    markets: read(s.markets, "markets"),
    funding: read(s.funding, "funding"),
    liquidated: read(s.liquidated, "liquidated"),
  };
}

/** Reads the `data` of a `GET /traders/days` answer, block by block (it has no envelope field of its own). */
export function parseTradersDays(raw: unknown): TradersDays {
  if (raw === null || typeof raw !== "object") throw new Error(CONTRACT_MISMATCH);
  const blocks = raw as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = TRADERS_DAYS_BLOCK_SCHEMAS;
  return { active: read(s.active, "active"), fees: read(s.fees, "fees"), liquidated: read(s.liquidated, "liquidated"), btc: read(s.btc, "btc") };
}
