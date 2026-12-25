import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { gapSchema } from "./activity-types";
import { asOfSchema, HIP4_CATEGORIES, HIP4_CLOSE_KEYS, marketRowShape, type Hip4AsOf, type Hip4Category } from "./types";

/**
 * Contract of `GET /hip4/settled`: the front's own copy of the backend schemas (`src/contracts/hip4/settled.ts` in the API
 * repo). `scripts/check-hip4-contract.mjs` parses the recorded answers with it.
 *
 * A RESULT is one outcome that settled: a question gives one per named outcome, and its unnamed fallback is never one. It
 * is what Hyperliquid settled the outcome to (`fraction`: 1 is Yes, 0 is No, anything between pays that part of 1 USDC),
 * never a last trade. `settledAtSource` says what `settledAt` is: the instant the data provider holds, or only the moment
 * the back saw the market gone from Hyperliquid's list (`detected`, true to `uncertaintyMs` before it). Times are epoch
 * milliseconds; a day is UTC and named by its first instant. `glance`, `days`, `awaiting` and `breakdown` are about every
 * result held; only `table` follows the filters.
 */

const time = z.int();
const count = z.int();
const nullableNumber = z.nullable(z.number());

export const HIP4_RESULT_KINDS = ["yes", "no", "fraction"] as const;
export type Hip4ResultKind = (typeof HIP4_RESULT_KINDS)[number];

/** What the source gives with a result: the price it was settled on, or nothing more. */
export const HIP4_RESULT_DETAILS = ["price", "none"] as const;
export type Hip4ResultDetail = (typeof HIP4_RESULT_DETAILS)[number];

export const HIP4_SETTLED_SORTS = ["settled", "closes", "delay"] as const;
export type Hip4SettledSort = (typeof HIP4_SETTLED_SORTS)[number];

export const HIP4_SETTLED_SIZES = [25, 50, 100] as const;
export type Hip4SettledSize = (typeof HIP4_SETTLED_SIZES)[number];

/** The longest search the route takes. */
export const HIP4_SEARCH_MAX = 64;

/** The results the back keeps: the newest of them, so a count at this figure is not the whole history. */
export const HIP4_SETTLED_ROWS_MAX = 10_000;

/** A result as the page lists it. */
export const settledRowSchema = z.object({
  outcomeId: count,
  /** The market it belongs to: its question, or the outcome itself. */
  market: z.object({ kind: z.enum(["question", "outcome"]), id: count }),
  /** The market's title, verbatim; null when no source gives one. */
  title: z.nullable(z.string()),
  /** The outcome's name within its question; null when the outcome is the market. */
  outcomeName: z.nullable(z.string()),
  /** Null when nothing says it. */
  category: z.nullable(z.enum(HIP4_CATEGORIES)),
  /** The registry name of the deployer, or `protocol`; null when nothing says it. */
  deployer: z.nullable(z.string()),
  result: z.object({ kind: z.enum(HIP4_RESULT_KINDS), fraction: z.number() }),
  detail: z.enum(HIP4_RESULT_DETAILS),
  settlementPrice: nullableNumber,
  closesAt: z.nullable(time),
  closesKey: z.nullable(z.enum(HIP4_CLOSE_KEYS)),
  settledAt: time,
  settledAtSource: z.enum(["provider", "detected"]),
  uncertaintyMs: count,
  /** `settledAt - closesAt`; null without a closing time, with a detected instant, or when it settled before it closed. */
  delayMs: z.nullable(count),
  /** The market's figures at the last reading that still listed it; null for a result that was never seen open. */
  before: z.nullable(z.object({ at: time, contracts24h: nullableNumber, collateralUsdc: nullableNumber })),
});
export type Hip4SettledRow = z.infer<typeof settledRowSchema>;

const byKind = { yes: count, no: count, fraction: count };
/** The median and the longest of the results that have a delay, `of` of them; null when there is none. */
const delaySchema = z.object({ medianMs: z.nullable(count), maxMs: z.nullable(count), of: count });
export type Hip4SettledDelay = z.infer<typeof delaySchema>;

export const settledGlanceSchema = z.object({
  /** Results held: the newest `HIP4_SETTLED_ROWS_MAX` at most. */
  results: count,
  /** Results of the last 7 UTC days, the day of the last reading included. */
  last7d: count,
  byKind: z.object(byKind),
  bySource: z.object({ provider: count, detected: count }),
  delay: delaySchema,
  coverage: z.object({
    /** The oldest result held. */
    since: z.nullable(time),
    /** Since when every market that leaves the list is followed; before it only the recurring markets are held. */
    followedSince: z.nullable(time),
    /** The intervals the back could not follow: a market that settled in one may be missing. The latest last. */
    gaps: z.array(gapSchema),
    /** Outcomes gone from the list whose result is still to be read. */
    pending: count,
    /** Outcomes gone whose result could not be read. They are in no count of results. */
    unread: count,
  }),
});
export type Hip4SettledGlance = z.infer<typeof settledGlanceSchema>;

/** `days`: results by UTC day of `settledAt`, the oldest first; a day a gap touches is `partial`. */
export const settledDaysSchema = z.object({ points: z.array(z.object({ ...byKind, at: time, partial: z.boolean() })) });
export type Hip4SettledDays = z.infer<typeof settledDaysSchema>;
export type Hip4SettledDay = Hip4SettledDays["points"][number];

/** `awaiting`: markets whose closing time has passed and that are still listed, the longest wait first. */
export const settledAwaitingSchema = z.object({
  total: count,
  marketsOpen: count,
  rows: z.array(z.object({ ...marketRowShape, waitMs: count })),
});
export type Hip4SettledAwaiting = z.infer<typeof settledAwaitingSchema>;
export type Hip4AwaitingRow = Hip4SettledAwaiting["rows"][number];

const group = { ...byKind, results: count, delay: delaySchema };
export const settledBreakdownSchema = z.object({
  byDetail: z.array(z.object({ ...group, detail: z.enum(HIP4_RESULT_DETAILS) })),
  /** `null` is the results nothing gives a category for. */
  byCategory: z.array(z.object({ ...group, category: z.nullable(z.enum(HIP4_CATEGORIES)) })),
  /** Every registry entry, `protocol`, and the names only results carry; `null` is a deployer nothing says. */
  byDeployer: z.array(z.object({ ...group, deployer: z.nullable(z.string()), inRegistry: z.boolean() })),
});
export type Hip4SettledBreakdown = z.infer<typeof settledBreakdownSchema>;

/** `all` is the results that pass the other filters; `values` how many of them have each value of this one. */
const facet = z.object({ all: count, values: z.record(z.string(), count) });

export const settledTableSchema = z.object({
  total: count,
  /** A page past the last is served as the last one. */
  page: count,
  size: count,
  sort: z.enum(HIP4_SETTLED_SORTS),
  dir: z.enum(["asc", "desc"]),
  /** Rows without the measure sorted by come last in both directions. */
  rows: z.array(settledRowSchema),
  counts: z.object({ category: facet, deployer: facet, result: facet, detail: facet }),
});
export type Hip4SettledTable = z.infer<typeof settledTableSchema>;

/** The blocks of the answer, with their schema: the contract check walks it. */
export const HIP4_SETTLED_BLOCK_SCHEMAS = {
  glance: blockSchema(settledGlanceSchema),
  days: blockSchema(settledDaysSchema),
  awaiting: blockSchema(settledAwaitingSchema),
  breakdown: blockSchema(settledBreakdownSchema),
  table: blockSchema(settledTableSchema),
} as const;

/** The part of the answer that must be right for it to be read at all. */
export const hip4SettledEnvelopeSchema = z.object({ asOf: asOfSchema });

/** What `parseHip4Settled` hands the page. */
export interface Hip4Settled {
  asOf: Hip4AsOf;
  glance: Block<Hip4SettledGlance>;
  days: Block<Hip4SettledDays>;
  awaiting: Block<Hip4SettledAwaiting>;
  breakdown: Block<Hip4SettledBreakdown>;
  table: Block<Hip4SettledTable>;
}

/** What the page asks of the table: a filter left `null` is not sent. `deployer` is a registry name or `protocol`. */
export interface Hip4SettledQuery {
  category: Hip4Category | null;
  deployer: string | null;
  result: Hip4ResultKind | null;
  detail: Hip4ResultDetail | null;
  q: string | null;
  sort: Hip4SettledSort;
  dir: "asc" | "desc";
  page: number;
  size: Hip4SettledSize;
}

/** The query the page opens on, and the one the route answers with no parameter. */
export const HIP4_SETTLED_DEFAULT_QUERY: Hip4SettledQuery = { category: null, deployer: null, result: null, detail: null, q: null, sort: "settled", dir: "desc", page: 1, size: 25 };

/** One read of the route: its answer, or the deployer asked for being one the back does not know. */
export type Hip4SettledRead = { known: true; answer: Hip4Settled } | { known: false };

/** The reasons of the results blocks that the page words. */
export const HIP4_SETTLED_REASON = {
  off: "HIP4_SETTLEMENTS_OFF",
  noCopy: "HIP4_SETTLEMENTS_NO_COPY",
  seeding: "HIP4_SETTLEMENTS_SEEDING",
  providerLate: "HIP4_SETTLEMENTS_PROVIDER_LATE",
} as const;
