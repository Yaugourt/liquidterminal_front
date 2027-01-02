import type * as z from "@/lib/zod-mini";
import { HIP4_ACTIVITY_BLOCK_SCHEMAS, HIP4_ACTIVITY_HISTORY_BLOCK_SCHEMAS, hip4ActivityEnvelopeSchema, type Hip4Activity, type Hip4ActivityHistory } from "./activity-types";
import { HIP4_DEPLOYER_BLOCK_SCHEMAS, hip4DeployerEnvelopeSchema, type Hip4DeployerPage } from "./deployer-types";
import { HIP4_DEPLOYERS_BLOCK_SCHEMAS, hip4DeployersEnvelopeSchema, type Hip4Deployers } from "./deployers-types";
import { HIP4_FILLS_BLOCK_SCHEMA, hip4FillsEnvelopeSchema, type Hip4Fills } from "./fills-types";
import { HIP4_CANDLES_BLOCK_SCHEMA, HIP4_MARKET_BLOCK_SCHEMAS, hip4CandlesEnvelopeSchema, hip4MarketEnvelopeSchema, type Hip4Candles, type Hip4MarketPage } from "./market-types";
import { HIP4_MARKETS_BLOCK_SCHEMAS, hip4MarketsEnvelopeSchema, type Hip4Markets } from "./markets-types";
import { HIP4_SETTLED_BLOCK_SCHEMAS, hip4SettledEnvelopeSchema, type Hip4Settled } from "./settled-types";
import { HIP4_OVERVIEW_BLOCK_SCHEMAS, hip4OverviewEnvelopeSchema, type Block, type Hip4Overview } from "./types";

/** Reason given to a block whose data does not fit the contract: the panel reads it as an unavailable block, the others are not touched. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

/** Reads one block of an answer by name: the block, or an unavailable one when it does not fit its schema. */
function blockReader(raw: unknown) {
  const blocks = (raw ?? {}) as Record<string, unknown>;
  return <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
}

/**
 * Reads the `data` of a `GET /hip4/overview` answer. The envelope (`asOf`) must be right or this throws; each of the five
 * blocks is checked on its own, and a block that does not fit the contract becomes an unavailable one (reason
 * `CONTRACT_MISMATCH`) instead of failing the whole page. The three blocks the back has not built are not read.
 */
export function parseHip4Overview(raw: unknown): Hip4Overview {
  const envelope = hip4OverviewEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = HIP4_OVERVIEW_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    mostTraded: read(s.mostTraded, "mostTraded"),
    byCategory: read(s.byCategory, "byCategory"),
    byDeployer: read(s.byDeployer, "byDeployer"),
    closingSoon: read(s.closingSoon, "closingSoon"),
  };
}

/**
 * Reads the `data` of a `GET /hip4/deployers` answer, the same way: the envelope must be right, each block stands on its
 * own. The block the back has not built (`held`) is not read.
 */
export function parseHip4Deployers(raw: unknown): Hip4Deployers {
  const envelope = hip4DeployersEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = HIP4_DEPLOYERS_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    table: read(s.table, "table"),
    shares: read(s.shares, "shares"),
    delegations: read(s.delegations, "delegations"),
    fees: read(s.fees, "fees"),
  };
}

/**
 * Reads the `data` of a `GET /hip4/deployers/:venue` answer, the same way: the envelope (`deployer`, `asOf`) must be
 * right, each block stands on its own. The block the back has not built (`settlements`) is not read.
 */
export function parseHip4Deployer(raw: unknown): Hip4DeployerPage {
  const envelope = hip4DeployerEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = HIP4_DEPLOYER_BLOCK_SCHEMAS;
  return {
    ...envelope,
    head: read(s.head, "head"),
    markets: read(s.markets, "markets"),
    delegations: read(s.delegations, "delegations"),
    fees: read(s.fees, "fees"),
  };
}

/** Reads the `data` of a `GET /hip4/activity` answer, the same way: the envelope must be right, each block stands on its own. */
export function parseHip4Activity(raw: unknown): Hip4Activity {
  const envelope = hip4ActivityEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = HIP4_ACTIVITY_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    where: read(s.where, "where"),
    mostTraded: read(s.mostTraded, "mostTraded"),
    sizes: read(s.sizes, "sizes"),
  };
}

/** Reads the `data` of a `GET /hip4/activity/history` answer: it has no envelope of its own, each block stands alone. */
export function parseHip4ActivityHistory(raw: unknown): Hip4ActivityHistory {
  const read = blockReader(raw);
  const s = HIP4_ACTIVITY_HISTORY_BLOCK_SCHEMAS;
  return { days: read(s.days, "days"), hours: read(s.hours, "hours") };
}

/** Reads the `data` of a `GET /hip4/fills` answer: the filters must be right, the one block stands on its own. */
export function parseHip4Fills(raw: unknown): Hip4Fills {
  const envelope = hip4FillsEnvelopeSchema.parse(raw);
  return { ...envelope, fills: blockReader(raw)(HIP4_FILLS_BLOCK_SCHEMA, "fills") };
}

/** Reads the `data` of a `GET /hip4/settled` answer, the same way: the envelope must be right, each block stands on its own. */
export function parseHip4Settled(raw: unknown): Hip4Settled {
  const envelope = hip4SettledEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = HIP4_SETTLED_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    days: read(s.days, "days"),
    awaiting: read(s.awaiting, "awaiting"),
    breakdown: read(s.breakdown, "breakdown"),
    table: read(s.table, "table"),
  };
}

/**
 * Reads the `data` of a `GET /hip4/markets` answer, the same way: the envelope must be right, each block stands on its
 * own. The block the back has not built (`quotes`) is not read.
 */
export function parseHip4Markets(raw: unknown): Hip4Markets {
  const envelope = hip4MarketsEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = HIP4_MARKETS_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    schedule: read(s.schedule, "schedule"),
    awaiting: read(s.awaiting, "awaiting"),
    odds: read(s.odds, "odds"),
    table: read(s.table, "table"),
  };
}

/**
 * Reads the `data` of a `GET /hip4/market/:kind/:id` answer: the envelope (`asOf`, `asked`) must be right, each block
 * stands on its own.
 */
export function parseHip4Market(raw: unknown): Hip4MarketPage {
  const envelope = hip4MarketEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = HIP4_MARKET_BLOCK_SCHEMAS;
  return {
    ...envelope,
    head: read(s.head, "head"),
    outcomes: read(s.outcomes, "outcomes"),
    rules: read(s.rules, "rules"),
    result: read(s.result, "result"),
  };
}

/** Reads the `data` of a `GET /hip4/market/:kind/:id/candles` answer. */
export function parseHip4Candles(raw: unknown): Hip4Candles {
  const envelope = hip4CandlesEnvelopeSchema.parse(raw);
  return { ...envelope, candles: blockReader(raw)(HIP4_CANDLES_BLOCK_SCHEMA, "candles") };
}
