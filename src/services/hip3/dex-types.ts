import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { capMarketSchema, dexCapSchema, stakeSchema } from "./dexs-types";
import { HIP3_HISTORY_RANGES, historyDexSeriesSchema, type Hip3HistoryRange } from "./types";

/**
 * Contract of the page of one HIP-3 DEX: the front's own copy of `src/contracts/hip3/{dexs,history,traders,events,registrations}.ts`
 * in the API repo, for `GET /hip3/dexs/:dex`, `GET /hip3/dexs/:dex/history`, `GET /hip3/dexs/:dex/traders`,
 * `GET /hip3/events?dex=` and `GET /hip3/registrations?dex=`. `scripts/check-hip3-contract.mjs` parses the recorded answers with it.
 *
 * Units as on the DEXs tab: dollars `...Usd`, HYPE `...Hype`, shares as fractions, `usedPct` and `capUsedPct` in percent,
 * `gapBp` in basis points, times epoch milliseconds, days `YYYY-MM-DD` in UTC. A figure that cannot be known is `null`,
 * never 0; a true 0 (a halted DEX has no volume) stays 0.
 */

const nullableNumber = z.nullable(z.number());
const count = z.int();
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));

/* ------------------------------------------------------------------ */
/* GET /hip3/dexs/:dex                                                 */
/* ------------------------------------------------------------------ */

/** `identity`: who the DEX is and whether it trades. A halted DEX answers like any other. */
export const dexIdentitySchema = z.object({
  dex: z.string(),
  fullName: z.nullable(z.string()),
  status: z.enum(["active", "halted"]),
  collateral: z.nullable(z.object({ tokenId: count, symbol: z.nullable(z.string()) })),
  deployer: z.nullable(z.string()),
  createdAt: z.nullable(count),
  firstRegisteredAt: z.nullable(count),
  marketsListed: count,
  marketsLive: count,
  marketsHalted: count,
  /** For a halted DEX, the minute the journal first saw it halted; null (with `haltedSinceReason`) when it never did. */
  haltedSince: z.nullable(count),
  haltedSinceReason: z.nullable(z.string()),
});
export type Hip3DexIdentity = z.infer<typeof dexIdentitySchema>;

/** `ribbon`: activity, fees, stake, net deposit and registrations of the DEX. */
export const dexRibbonSchema = z.object({
  volumeUsd: nullableNumber,
  oiUsd: nullableNumber,
  volumeShare: nullableNumber,
  oiShare: nullableNumber,
  /** Its place among the active DEX by volume; null for a halted DEX. */
  rank: z.nullable(z.object({ position: count, of: count })),
  volumeOverOi: nullableNumber,
  feesUsd: nullableNumber,
  trades: nullableNumber,
  feesMarkets: count,
  feeRateBp: nullableNumber,
  feesPerTradeUsd: nullableNumber,
  cap: z.nullable(dexCapSchema),
  stake: z.nullable(z.object({ ...stakeSchema.shape, requiredHype: z.number() })),
  netDepositUsd: nullableNumber,
  registrations: z.nullable(z.object({ registered: count, failed: count, last30d: z.object({ registered: count, failed: count }), firstAt: z.nullable(count) })),
});
export type Hip3DexRibbon = z.infer<typeof dexRibbonSchema>;

/** `caps`: the DEX's cap and how near its markets are to their own. */
export const dexCapsSchema = z.object({
  dex: z.nullable(dexCapSchema),
  marketsWithCap: z.nullable(count),
  marketsListed: count,
  marketCaps: z.object({ liveWithCap: count, overHalf: count, fullest: z.nullable(capMarketSchema), nearest: z.array(capMarketSchema) }),
});
export type Hip3DexCaps = z.infer<typeof dexCapsSchema>;

/** One market of the DEX. A halted market has volume, open interest, fees and trades of 0 (a fact) and no price, funding, gap, cap use or category. */
export const marketRowSchema = z.object({
  /** The Perpetuals market id (`xyz:SP500`). */
  id: z.string(),
  name: z.string(),
  /** `live` has a row in the market snapshot, `halted` is delisted, `not_read` is listed but no source gave it a row yet. */
  status: z.enum(["live", "halted", "not_read"]),
  category: z.nullable(z.string()),
  volumeUsd: nullableNumber,
  oiUsd: nullableNumber,
  capUsd: nullableNumber,
  capUsedPct: nullableNumber,
  fundingYr: nullableNumber,
  gapBp: nullableNumber,
  feesUsd: nullableNumber,
  trades: nullableNumber,
  maxLeverage: nullableNumber,
  markPx: nullableNumber,
  oraclePx: nullableNumber,
  marginMode: z.nullable(z.string()),
  growth: z.nullable(z.boolean()),
  feeScale: nullableNumber,
  feeScaleChangedAt: z.nullable(count),
  fundingMultiplier: nullableNumber,
});
export type Hip3DexMarketRow = z.infer<typeof marketRowSchema>;

export const dexMarketsSchema = z.object({ rows: z.array(marketRowSchema) });
export type Hip3DexMarkets = z.infer<typeof dexMarketsSchema>;

/** `oracle`: how far the live markets' marks sit from their oracle prices. */
export const dexOracleSchema = z.object({
  thresholdBp: z.number(),
  markets: count,
  compared: count,
  staleRows: count,
  medianBp: nullableNumber,
  weighted: z.object({
    n: count,
    avg: nullableNumber,
    med: nullableNumber,
    flip: z.boolean(),
    influencer: z.nullable(z.object({ id: z.string(), without: z.number() })),
    head: nullableNumber,
    headKind: z.nullable(z.enum(["avg", "med"])),
  }),
  over: z.object({ count, oiUsd: z.number() }),
  largestOi: z.nullable(z.object({ market: z.string(), share: z.number() })),
  widest: z.array(z.object({ market: z.string(), gapBp: z.number(), oiUsd: nullableNumber })),
});
export type Hip3DexOracle = z.infer<typeof dexOracleSchema>;

const growthGroup = z.object({ markets: count, volumeUsd: z.number(), oiUsd: z.number() });

/** `settings`: what the deployer set on the DEX. */
export const dexSettingsSchema = z.object({
  collateral: z.nullable(z.object({ tokenId: count, symbol: z.nullable(z.string()) })),
  growth: z.nullable(z.object({ growth: count, standard: count, unknown: count, share: nullableNumber, basis: z.enum(["live", "listed"]) })),
  growthFlow: z.nullable(z.object({ growth: growthGroup, standard: growthGroup, unlisted: count, volumeShare: nullableNumber, oiShare: nullableNumber })),
  feeScale: z.nullable(z.object({ min: nullableNumber, max: nullableNumber, atOne: count })),
  marginModes: z.array(z.object({ mode: z.nullable(z.string()), markets: count })),
  fundingMultipliers: z.nullable(z.array(z.object({ value: z.number(), markets: count }))),
  szCapPerPerp: nullableNumber,
  maxTransferUsd: nullableNumber,
  marketsWithCap: z.nullable(count),
  marketsListed: count,
  netDepositUsd: nullableNumber,
});
export type Hip3DexSettings = z.infer<typeof dexSettingsSchema>;

const roleHolder = z.object({ address: z.string(), alsoOn: z.array(z.string()) });

/** `roles`: who holds each role. A role nobody holds is `null` (unless the block says `HIP3_ROLES_NOT_READ`). */
export const dexRolesSchema = z.object({
  deployer: z.nullable(roleHolder),
  feeRecipient: z.nullable(roleHolder),
  oracleUpdater: z.nullable(roleHolder),
  subDeployers: z.array(z.object({ ...roleHolder.shape, permissions: z.array(z.string()) })),
});
export type Hip3DexRoles = z.infer<typeof dexRolesSchema>;

/** The names of the blocks of `GET /hip3/dexs/:dex`, with their schema. */
export const HIP3_DEX_BLOCK_SCHEMAS = {
  identity: blockSchema(dexIdentitySchema),
  ribbon: blockSchema(dexRibbonSchema),
  caps: blockSchema(dexCapsSchema),
  markets: blockSchema(dexMarketsSchema),
  oracle: blockSchema(dexOracleSchema),
  settings: blockSchema(dexSettingsSchema),
  roles: blockSchema(dexRolesSchema),
} as const;

/** What `parseHip3Dex` hands the page. */
export interface Hip3DexPage {
  updatedAt: number;
  seq: number | null;
  identity: Block<Hip3DexIdentity>;
  ribbon: Block<Hip3DexRibbon>;
  caps: Block<Hip3DexCaps>;
  markets: Block<Hip3DexMarkets>;
  oracle: Block<Hip3DexOracle>;
  settings: Block<Hip3DexSettings>;
  roles: Block<Hip3DexRoles>;
}

/** What the page read: the DEX, or the registry's answer that no such code exists (404 `HIP3_DEX_UNKNOWN`). */
export type Hip3DexRead = { known: true; page: Hip3DexPage } | { known: false };

/** The part of the answer that must be right for it to be read at all. */
export const hip3DexEnvelopeSchema = z.object({ updatedAt: count, seq: z.nullable(count) });

/* ------------------------------------------------------------------ */
/* GET /hip3/dexs/:dex/history                                         */
/* ------------------------------------------------------------------ */

/** The data of the `history` block of one DEX: the days shared with the section's view, and this DEX's series. */
export const dexHistoryDataSchema = z.object({
  range: z.enum(HIP3_HISTORY_RANGES),
  definition: z.object({ day: z.literal("utc"), standingHour: z.literal(23), volume: z.literal("rolling-24h-at-day-end"), openInterest: z.literal("at-day-end") }),
  days: z.array(day),
  incomplete: z.nullable(z.object({ day, asOfMs: z.nullable(count) })),
  coverage: z.object({ tableFirstDay: z.nullable(day), missingDays: count }),
  series: historyDexSeriesSchema,
});
export type Hip3DexHistoryData = z.infer<typeof dexHistoryDataSchema>;

export const HIP3_DEX_HISTORY_BLOCK_SCHEMA = blockSchema(dexHistoryDataSchema);
export const hip3DexHistoryEnvelopeSchema = z.object({ updatedAt: count, range: z.enum(HIP3_HISTORY_RANGES), dex: z.string() });

export interface Hip3DexHistory {
  updatedAt: number;
  range: Hip3HistoryRange;
  dex: string;
  history: Block<Hip3DexHistoryData>;
}

/* ------------------------------------------------------------------ */
/* GET /hip3/dexs/:dex/traders                                         */
/* ------------------------------------------------------------------ */

/** One trader of the ranking: the provider's order (by volume), `feesUsd` signed, the zero address flagged. */
export const traderRowSchema = z.object({
  rank: z.int(),
  address: z.string(),
  zeroAddress: z.boolean(),
  volumeUsd: z.number(),
  feesUsd: z.number(),
  trades: count,
  realizedPnlUsd: z.number(),
});
export type Hip3DexTrader = z.infer<typeof traderRowSchema>;

/** The `traders` block's data. The window is `rolling`: the provider does not say how long it is, so it is never called "all time". */
export const dexTradersDataSchema = z.object({ window: z.literal("rolling"), rows: z.array(traderRowSchema), unreadRows: count });
export type Hip3DexTradersData = z.infer<typeof dexTradersDataSchema>;

export const HIP3_DEX_TRADERS_BLOCK_SCHEMA = blockSchema(dexTradersDataSchema);
export const hip3DexTradersEnvelopeSchema = z.object({ updatedAt: z.nullable(count), dex: z.string(), status: z.nullable(z.enum(["active", "halted"])) });

export interface Hip3DexTraders {
  updatedAt: number | null;
  dex: string;
  status: "active" | "halted" | null;
  traders: Block<Hip3DexTradersData>;
}

/* ------------------------------------------------------------------ */
/* GET /hip3/events?dex=                                               */
/* ------------------------------------------------------------------ */

/** The kinds of change the journal keeps for a DEX, then for its markets. */
export const HIP3_DEX_EVENT_KINDS = [
  "dex_listed",
  "dex_halted",
  "dex_resumed",
  "fee_scale",
  "growth_mode",
  "deployer_changed",
  "oracle_updater_changed",
  "fee_recipient_changed",
  "sub_deployers_changed",
  "cap_changed",
  "stake_low",
  "stake_withdrawal",
] as const;
export const HIP3_MARKET_EVENT_KINDS = ["listed", "delisted", "leverage", "cap_hit", "cap_exit", "isolated_only"] as const;
export const HIP3_EVENT_KINDS = [...HIP3_DEX_EVENT_KINDS, ...HIP3_MARKET_EVENT_KINDS] as const;
export type Hip3EventKind = (typeof HIP3_EVENT_KINDS)[number];

/** One change: the minute it was first seen in (not when it happened), and the values before and after as text. */
export const eventRowSchema = z.object({
  time: count,
  confirmedAt: z.nullable(count),
  scope: z.enum(["dex", "market"]),
  dex: z.string(),
  market: z.nullable(z.string()),
  kind: z.enum(HIP3_EVENT_KINDS),
  from: z.nullable(z.string()),
  to: z.nullable(z.string()),
  source: z.string(),
});
export type Hip3DexEvent = z.infer<typeof eventRowSchema>;

export const dexEventsDataSchema = z.object({ since: z.nullable(count), lookedAt: z.nullable(count), matching: count, rows: z.array(eventRowSchema) });
export type Hip3DexEventsData = z.infer<typeof dexEventsDataSchema>;

export const HIP3_DEX_EVENTS_BLOCK_SCHEMA = blockSchema(dexEventsDataSchema);
export const hip3DexEventsEnvelopeSchema = z.object({ updatedAt: count });

export interface Hip3DexEvents {
  updatedAt: number;
  events: Block<Hip3DexEventsData>;
}

/* ------------------------------------------------------------------ */
/* GET /hip3/registrations?dex=                                        */
/* ------------------------------------------------------------------ */

export const HIP3_REGISTRATION_CAUSES = [
  "below_auction_price",
  "price_above_max",
  "auction_completed",
  "invalid_deployer",
  "invalid_dex",
  "stake_too_low",
  "unified_account",
  "abstractions_enabled",
  "name_charset",
  "name_length",
  "other",
] as const;
export type Hip3RegistrationCause = (typeof HIP3_REGISTRATION_CAUSES)[number];

/** One attempt to register a market, newest first. `gasUsed` is signed as the feed gives it and is never dollars. */
export const registrationRowSchema = z.object({
  time: count,
  user: z.string(),
  market: z.string(),
  dex: z.nullable(z.string()),
  status: z.enum(["ok", "failed"]),
  error: z.nullable(z.string()),
  cause: z.nullable(z.enum(HIP3_REGISTRATION_CAUSES)),
  causeGroup: z.nullable(z.string()),
  gasUsed: nullableNumber,
  gasAbs: nullableNumber,
  reserve: z.boolean(),
  dexSchema: z.boolean(),
  hash: z.string(),
  block: z.nullable(count),
});
export type Hip3DexRegistrationRow = z.infer<typeof registrationRowSchema>;

export const HIP3_REGISTRATION_STATUSES = ["all", "ok", "failed"] as const;
export type Hip3RegistrationStatusFilter = (typeof HIP3_REGISTRATION_STATUSES)[number];

/** The raw answer: a page object that carries its own block fields (it has no `unavailable`: no copy is a 503). */
export const registrationsPageSchema = z.object({
  status: z.enum(["ok", "stale", "partial"]),
  readAt: count,
  source: z.array(z.enum(["hyperliquid", "hypedexer", "liquidterminal"])),
  reasons: z.array(z.string()),
  query: z.object({ status: z.enum(HIP3_REGISTRATION_STATUSES), dex: z.nullable(z.string()), window: z.enum(["30d", "90d", "all"]) }),
  windowStartsAt: z.nullable(count),
  windowEndsAt: z.nullable(count),
  firstAt: z.nullable(count),
  truncated: z.boolean(),
  counts: z.object({ ok: count, failed: count }),
  total: count,
  page: count,
  pageSize: count,
  pages: count,
  rows: z.array(registrationRowSchema),
});
export type Hip3DexRegistrationsRaw = z.infer<typeof registrationsPageSchema>;

/** What the page holds of one page of attempts (the block's `data`). */
export interface Hip3DexRegistrationsData {
  query: Hip3DexRegistrationsRaw["query"];
  windowStartsAt: number | null;
  windowEndsAt: number | null;
  firstAt: number | null;
  truncated: boolean;
  counts: { ok: number; failed: number };
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  rows: Hip3DexRegistrationRow[];
}

/** The registrations read as a block: `unavailable` (with a reason) when the backend has no copy. */
export type Hip3DexRegistrations = Block<Hip3DexRegistrationsData>;
