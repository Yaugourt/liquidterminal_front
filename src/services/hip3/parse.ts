import type * as z from "@/lib/zod-mini";
import {
  HIP3_DEX_BLOCK_SCHEMAS,
  HIP3_DEX_EVENTS_BLOCK_SCHEMA,
  HIP3_DEX_HISTORY_BLOCK_SCHEMA,
  HIP3_DEX_TRADERS_BLOCK_SCHEMA,
  hip3DexEnvelopeSchema,
  hip3DexEventsEnvelopeSchema,
  hip3DexHistoryEnvelopeSchema,
  hip3DexTradersEnvelopeSchema,
  registrationsPageSchema,
  type Hip3DexEvents,
  type Hip3DexHistory,
  type Hip3DexPage,
  type Hip3DexRegistrations,
  type Hip3DexTraders,
} from "./dex-types";
import { HIP3_AUCTIONS_BLOCK_SCHEMAS, HIP3_AUCTIONS_OPTIONAL_BLOCK_SCHEMAS, hip3AuctionsEnvelopeSchema, type Hip3Auctions } from "./auctions-types";
import { HIP3_SHARE_BLOCK_SCHEMAS, hip3ShareEnvelopeSchema, type Hip3Share } from "./share-types";
import { HIP3_DEXS_BLOCK_SCHEMAS, HIP3_DEXS_OPTIONAL_BLOCK_SCHEMAS, hip3DexsEnvelopeSchema, type Hip3Dexs } from "./dexs-types";
import { HIP3_HISTORY_BLOCK_SCHEMA, HIP3_OVERVIEW_BLOCK_SCHEMAS, hip3HistoryEnvelopeSchema, hip3OverviewEnvelopeSchema, type Block, type Hip3History, type Hip3Overview } from "./types";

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

/** The same for blocks an older back does not send: a block that is absent stays absent, never an unavailable one. */
function optionalBlockReader(raw: unknown) {
  const read = blockReader(raw);
  return <K extends string, T>(schema: z.ZodMiniType<Block<T>>, key: K): Partial<Record<K, Block<T>>> =>
    (raw as Record<string, unknown> | null)?.[key] === undefined ? {} : ({ [key]: read(schema, key) } as Record<K, Block<T>>);
}

/**
 * Reads the `data` of a `GET /hip3/overview` answer. The envelope (`updatedAt`, `seq`, `inputs`) must be right or this
 * throws; each block is checked on its own, and a block that does not fit the contract becomes an unavailable one
 * (reason `CONTRACT_MISMATCH`) instead of failing the whole page.
 */
export function parseHip3Overview(raw: unknown): Hip3Overview {
  const envelope = hip3OverviewEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = HIP3_OVERVIEW_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    byDex: read(s.byDex, "byDex"),
    history: read(s.history, "history"),
    oracleGap: read(s.oracleGap, "oracleGap"),
    auction: read(s.auction, "auction"),
    halted: read(s.halted, "halted"),
    registrations: read(s.registrations, "registrations"),
  };
}

/** Reads the `data` of a `GET /hip3/share` answer: the envelope strictly, the share and the mix block each on its own. */
export function parseHip3Share(raw: unknown): Hip3Share {
  const envelope = hip3ShareEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  return { ...envelope, share: read(HIP3_SHARE_BLOCK_SCHEMAS.share, "share"), mix: read(HIP3_SHARE_BLOCK_SCHEMAS.mix, "mix") };
}

/** Reads the `data` of a `GET /hip3/history?range=` answer: the envelope strictly, the history block on its own. */
export function parseHip3History(raw: unknown): Hip3History {
  const envelope = hip3HistoryEnvelopeSchema.parse(raw);
  return { ...envelope, history: blockReader(raw)(HIP3_HISTORY_BLOCK_SCHEMA, "history") };
}

/**
 * Reads the `data` of a `GET /hip3/dexs` answer. The envelope (`updatedAt`, `seq`) must be right or this throws; each
 * block is checked on its own, and a block that does not fit the contract becomes an unavailable one (reason
 * `CONTRACT_MISMATCH`) instead of failing the whole page.
 */
export function parseHip3Dexs(raw: unknown): Hip3Dexs {
  const envelope = hip3DexsEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const optional = optionalBlockReader(raw);
  const s = HIP3_DEXS_BLOCK_SCHEMAS;
  return {
    ...envelope,
    ribbon: read(s.ribbon, "ribbon"),
    registry: read(s.registry, "registry"),
    growth: read(s.growth, "growth"),
    addresses: read(s.addresses, "addresses"),
    stake: read(s.stake, "stake"),
    ...optional(HIP3_DEXS_OPTIONAL_BLOCK_SCHEMAS.liveMarkets, "liveMarkets"),
    ...optional(HIP3_DEXS_OPTIONAL_BLOCK_SCHEMAS.registrationsByMonth, "registrationsByMonth"),
  };
}

/**
 * Reads the `data` of a `GET /hip3/dexs/:dex` answer. As the DEXs tab: the envelope strictly, each of the seven blocks on
 * its own (a block that does not fit the contract becomes an unavailable one, reason `CONTRACT_MISMATCH`).
 */
export function parseHip3Dex(raw: unknown): Hip3DexPage {
  const envelope = hip3DexEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = HIP3_DEX_BLOCK_SCHEMAS;
  return {
    ...envelope,
    identity: read(s.identity, "identity"),
    ribbon: read(s.ribbon, "ribbon"),
    caps: read(s.caps, "caps"),
    markets: read(s.markets, "markets"),
    oracle: read(s.oracle, "oracle"),
    settings: read(s.settings, "settings"),
    roles: read(s.roles, "roles"),
  };
}

/** Reads the `data` of a `GET /hip3/dexs/:dex/history?range=` answer: the envelope strictly, the history block on its own. */
export function parseHip3DexHistory(raw: unknown): Hip3DexHistory {
  const envelope = hip3DexHistoryEnvelopeSchema.parse(raw);
  return { ...envelope, history: blockReader(raw)(HIP3_DEX_HISTORY_BLOCK_SCHEMA, "history") };
}

/** Reads the `data` of a `GET /hip3/dexs/:dex/traders` answer: the envelope strictly, the traders block on its own. */
export function parseHip3DexTraders(raw: unknown): Hip3DexTraders {
  const envelope = hip3DexTradersEnvelopeSchema.parse(raw);
  return { ...envelope, traders: blockReader(raw)(HIP3_DEX_TRADERS_BLOCK_SCHEMA, "traders") };
}

/** Reads the `data` of a `GET /hip3/events?dex=` answer: the envelope strictly, the events block on its own. */
export function parseHip3DexEvents(raw: unknown): Hip3DexEvents {
  const envelope = hip3DexEventsEnvelopeSchema.parse(raw);
  return { ...envelope, events: blockReader(raw)(HIP3_DEX_EVENTS_BLOCK_SCHEMA, "events") };
}

/** An unavailable block carrying one reason: what a lazy read becomes when the backend answers 503 or the data does not fit. */
export function unavailableBlock<T>(reason: string): Block<T> {
  return { status: "unavailable", readAt: null, source: [], reasons: [reason], data: null };
}

/**
 * Reads the `data` of a `GET /hip3/registrations?dex=` answer into a block: the answer is a page object that carries
 * its own `status`, `readAt`, `source` and `reasons`. An answer that does not fit the contract is an unavailable block.
 */
export function parseHip3DexRegistrations(raw: unknown): Hip3DexRegistrations {
  const parsed = registrationsPageSchema.safeParse(raw);
  if (!parsed.success) return mismatch();
  const { status, readAt, source, reasons, rows, ...rest } = parsed.data;
  return { status, readAt, source, reasons, data: { ...rest, rows } };
}

/**
 * Reads the `data` of a `GET /hip3/auctions` answer. The envelope (`updatedAt`, `query`) must be right or this throws;
 * each block is checked on its own, and a block that does not fit the contract becomes an unavailable one
 * (reason `CONTRACT_MISMATCH`) instead of failing the whole tab.
 */
export function parseHip3Auctions(raw: unknown): Hip3Auctions {
  const envelope = hip3AuctionsEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const optional = optionalBlockReader(raw);
  const s = HIP3_AUCTIONS_BLOCK_SCHEMAS;
  return {
    ...envelope,
    ribbon: read(s.ribbon, "ribbon"),
    current: read(s.current, "current"),
    history: read(s.history, "history"),
    byDex: read(s.byDex, "byDex"),
    causes: read(s.causes, "causes"),
    ...optional(HIP3_AUCTIONS_OPTIONAL_BLOCK_SCHEMAS.registrationsByMonth, "registrationsByMonth"),
  };
}
