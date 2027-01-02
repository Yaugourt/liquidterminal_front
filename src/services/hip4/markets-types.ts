import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { deployerMarketSchema } from "./deployer-types";
import { asOfSchema, marketRowShape, type Hip4AsOf, type Hip4Category } from "./types";

/**
 * Contract of `GET /hip4/markets`, the Markets tab: the front's own copy of the backend schemas
 * (`src/contracts/hip4/markets-tab.ts` and `price.ts` in the API repo). `scripts/check-hip4-contract.mjs` parses the
 * recorded answers with it.
 *
 * `glance`, `schedule`, `awaiting` and `odds` are about every listed market; only `table` follows the filters. Every state and
 * every window is judged at the reading of the market list (`asOf.marketsAt`), never at the request. Units are those of
 * the Overview: contracts, never dollars; collateral in USDC by our own method; times in epoch milliseconds.
 *
 * The answer also carries the block `quotes` (what the order books quote): the back does not build it yet, the page draws
 * nothing for it, and the contract script fails the day it carries data. The same holds for the sum of the prices of a
 * question (`rows[].sum`), which needs those books.
 */

const count = z.int();
const nullableNumber = z.nullable(z.number());
const time = z.int();

export const HIP4_MARKET_SORTS = ["contracts", "collateral", "closes", "title"] as const;
export type Hip4MarketSort = (typeof HIP4_MARKET_SORTS)[number];

export const HIP4_MARKET_STATUSES = ["live", "awaiting"] as const;
export type Hip4MarketStatus = (typeof HIP4_MARKET_STATUSES)[number];

export const HIP4_MARKET_SIZES = [25, 50, 100] as const;
export type Hip4MarketSize = (typeof HIP4_MARKET_SIZES)[number];

/** `glance`: the ribbon. `live` and `awaiting` part the listed markets in two. */
export const marketsGlanceSchema = z.object({
  marketsOpen: z.object({ total: count, questions: count, isolated: count }),
  live: z.object({ total: count, questions: count, isolated: count }),
  awaiting: count,
  /** USDC locked, our method: every listed market, the live ones, those awaiting their result, and the largest one. */
  collateralUsdc: z.object({ total: nullableNumber, live: nullableNumber, awaiting: nullableNumber, largest: nullableNumber, method: z.literal("ours") }),
  /** Contracts in 24 h over every listed market, those of the sports markets among them, and the markets that traded at all. */
  contracts24h: z.object({ total: nullableNumber, sports: nullableNumber, marketsTraded: z.nullable(count) }),
  /** The live markets by the time left until they close: each window contains the one before. */
  closes: z.object({ h1: count, h24: count, d7: count, later: count, noKey: count }),
});
export type Hip4MarketsGlance = z.infer<typeof marketsGlanceSchema>;

/** Markets counted by category. */
const categoryCountsShape = { total: count, byCategory: z.record(z.string(), count) };
export const categoryCountsSchema = z.object(categoryCountsShape);
export type Hip4CategoryCounts = z.infer<typeof categoryCountsSchema>;

/** `schedule`: the live markets by UTC day of their closing time, the day of the reading first. */
export const marketsScheduleSchema = z.object({
  days: z.array(
    z.object({
      ...categoryCountsShape,
      at: time,
      /** USDC locked now in the markets of the day, our method; null when none of them has a figure. A back from before this field sends none. */
      collateralUsdc: z.optional(nullableNumber),
      /** Markets of the day with no figure: `collateralUsdc` is then a part of the day. */
      collateralUnknown: z.optional(count),
    })
  ),
  /** Closing after the last day of `days`. */
  later: categoryCountsSchema,
  /** Live markets no key gives a closing time for. */
  noKey: categoryCountsSchema,
});
export type Hip4MarketsSchedule = z.infer<typeof marketsScheduleSchema>;
export type Hip4ScheduleDay = Hip4MarketsSchedule["days"][number];

/** `awaiting`: the markets past their closing time that Hyperliquid still lists, the longest wait first, 8 at most. */
export const marketsAwaitingSchema = z.object({
  total: count,
  rows: z.array(z.object({ ...deployerMarketSchema.shape, delayMs: count })),
});
export type Hip4MarketsAwaiting = z.infer<typeof marketsAwaitingSchema>;

/** One strike of a ladder: the probability that the price is above it at the close, as the middle of its book gives it. */
export const oddsPointSchema = z.object({
  strike: z.number(),
  outcomeId: count,
  mid: z.number(),
  contracts24h: nullableNumber,
  /** False: likelier than a lower strike, which cannot be. Shown apart, never joined. */
  inOrder: z.boolean(),
});
export type Hip4OddsPoint = z.infer<typeof oddsPointSchema>;

/** `odds`: the "above X at T?" markets of one asset, closing time and deployer, the next to close first; only with five strikes that agree. */
export const marketsOddsSchema = z.object({
  rows: z.array(z.object({ asset: z.string(), closesAt: time, deployer: z.string(), /** Strikes listed and not quoted. */ unquoted: count, /** By rising strike. */ points: z.array(oddsPointSchema) })),
});
export type Hip4MarketsOdds = z.infer<typeof marketsOddsSchema>;
export type Hip4Ladder = Hip4MarketsOdds["rows"][number];

/**
 * A row of the list: the market's figures, the last price seen, and the sum of the prices of a question's outcomes (null
 * for a market that is one outcome; its value is null until the books are read).
 */
export const marketsRowSchema = z.object({
  ...marketRowShape,
  price: deployerMarketSchema.shape.price,
  sum: z.nullable(z.object({ value: nullableNumber, reason: z.nullable(z.string()) })),
});
export type Hip4ListedMarket = z.infer<typeof marketsRowSchema>;

/** `all` is the count without this filter, `values` how many each value would list, the other filters applied. */
const facet = z.object({ all: count, values: z.record(z.string(), count) });

export const marketsTableSchema = z.object({
  /** Markets that pass the filters. */
  total: count,
  /** A page past the last is served as the last one. */
  page: count,
  size: count,
  sort: z.enum(HIP4_MARKET_SORTS),
  dir: z.enum(["asc", "desc"]),
  /** Rows without the measure sorted by come last in both directions. */
  rows: z.array(marketsRowSchema),
  counts: z.object({ category: facet, deployer: facet, status: facet, closes: facet }),
  /** How a price is made. Read as free text: a later unit of the back reads the books and names another. */
  rules: z.object({ price: z.string(), maxSpreadPts: nullableNumber, minSize: nullableNumber }),
});
export type Hip4MarketsTable = z.infer<typeof marketsTableSchema>;

/** The blocks of the answer the page reads, with their schema: the parser and the contract check walk it. */
export const HIP4_MARKETS_BLOCK_SCHEMAS = {
  glance: blockSchema(marketsGlanceSchema),
  schedule: blockSchema(marketsScheduleSchema),
  awaiting: blockSchema(marketsAwaitingSchema),
  odds: blockSchema(marketsOddsSchema),
  table: blockSchema(marketsTableSchema),
} as const;

/** The block the back does not build yet: always `unavailable`, never read by the page. */
export const HIP4_MARKETS_NOT_BUILT_BLOCKS = { quotes: "HIP4_BOOKS_NOT_BUILT" } as const;

/** The part of the answer that must be right for it to be read at all. */
export const hip4MarketsEnvelopeSchema = z.object({ asOf: asOfSchema });

/** What `parseHip4Markets` hands the page. */
export interface Hip4Markets {
  asOf: Hip4AsOf;
  glance: Block<Hip4MarketsGlance>;
  schedule: Block<Hip4MarketsSchedule>;
  awaiting: Block<Hip4MarketsAwaiting>;
  /** An answer from before this block has none: the page then draws nothing for it. */
  odds: Block<Hip4MarketsOdds>;
  table: Block<Hip4MarketsTable>;
}

/** What the page asks of the table: a filter left `null` is not sent. `deployer` is a registry name or `protocol`. */
export interface Hip4MarketsQuery {
  category: Hip4Category | null;
  deployer: string | null;
  status: Hip4MarketStatus | null;
  q: string | null;
  sort: Hip4MarketSort;
  dir: "asc" | "desc";
  page: number;
  size: Hip4MarketSize;
}

/** The direction each sort starts in, the one the route takes when none is asked. */
export const HIP4_MARKET_SORT_DIR: Readonly<Record<Hip4MarketSort, "asc" | "desc">> = { contracts: "desc", collateral: "desc", closes: "asc", title: "asc" };

/** The query the page opens on, and the one the route answers with no parameter. */
export const HIP4_MARKETS_DEFAULT_QUERY: Hip4MarketsQuery = { category: null, deployer: null, status: null, q: null, sort: "contracts", dir: HIP4_MARKET_SORT_DIR.contracts, page: 1, size: 25 };

/** One read of the route: its answer, or the deployer asked for being one the back does not know. */
export type Hip4MarketsRead = { known: true; answer: Hip4Markets } | { known: false };
