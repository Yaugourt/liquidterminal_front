import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { settledRowSchema } from "./settled-types";
import { asOfSchema, HIP4_CATEGORIES, HIP4_CLOSE_KEYS } from "./types";

/**
 * Contract of `GET /hip4/market/:kind/:id` and `GET /hip4/market/:kind/:id/candles?outcome=`, the page of one market: the
 * front's own copy of the backend schemas (`src/contracts/hip4/market-page.ts` in the API repo).
 * `scripts/check-hip4-contract.mjs` parses the recorded answers with it.
 *
 * A market is a question or an outcome no question lists; a named outcome asked for is answered with its question, and
 * `asked` then differs from the market answered. The order book (our public `/ws`, `l4book`) and the latest trades
 * (`/hip4/fills?market=`) are not here. A volume is in contracts, collateral is USDC locked by our method, a price is
 * 0 to 1, a share is a fraction, times are epoch milliseconds. Absence is `null` with a reason, never 0.
 *
 * The reasons are read as free text, so that a new one does not turn a block into a mismatch.
 */

const time = z.int();
const count = z.int();
const nullableNumber = z.nullable(z.number());

export const marketRefSchema = z.object({ kind: z.enum(["question", "outcome"]), id: count });
export type Hip4MarketRef = z.infer<typeof marketRefSchema>;

/** Judged by the back at the reading of the list: `settled` is a market that left the list and has a result. */
export const HIP4_MARKET_STATES = ["live", "awaiting", "settled"] as const;
export type Hip4MarketState = (typeof HIP4_MARKET_STATES)[number];

export const marketDeadlineSchema = z.object({ at: time, key: z.enum(["resolutionDeadline", "decisionDeadline"]) });
export type Hip4MarketDeadline = z.infer<typeof marketDeadlineSchema>;

export const marketHeadSchema = z.object({
  kind: z.enum(["question", "outcome"]),
  id: count,
  /** Third-party data, verbatim. Null only for a settled result that no source gives a title for. */
  title: z.nullable(z.string()),
  category: z.nullable(z.enum(HIP4_CATEGORIES)),
  deployer: z.object({
    /** The registry name, or `protocol`; null for a settled result nothing gives a deployer for. */
    name: z.nullable(z.string()),
    address: z.nullable(z.string()),
    reason: z.nullable(z.string()),
  }),
  state: z.enum(HIP4_MARKET_STATES),
  closesAt: z.nullable(time),
  closesKey: z.nullable(z.enum(HIP4_CLOSE_KEYS)),
  /** The limit the rules give to settle or decide; `resolutionDeadline` is never a closing time. */
  deadline: z.nullable(marketDeadlineSchema),
  /** Named outcomes of a question, its fallback not counted; null for an isolated outcome and a settled market. */
  namedOutcomes: z.nullable(count),
  contracts24h: nullableNumber,
  /** The rank among the open markets, 1 the most. */
  contractsRank: z.nullable(count),
  collateralUsdc: nullableNumber,
  collateralRank: z.nullable(count),
  marketsOpen: z.nullable(count),
});
export type Hip4MarketHead = z.infer<typeof marketHeadSchema>;

/** The last trade of one side, as a price of that side; `complement`: taken from the other side (one minus its price). */
export const sidePriceSchema = z.object({
  value: nullableNumber,
  kind: z.nullable(z.string()),
  at: z.nullable(time),
  complement: z.boolean(),
  reason: z.nullable(z.string()),
});
export type Hip4SidePrice = z.infer<typeof sidePriceSchema>;

export const marketSideSchema = z.object({
  /** `#<10 × outcome + side>`: the book and the candles are read with it. */
  coin: z.string(),
  name: z.nullable(z.string()),
  price: sidePriceSchema,
});
export type Hip4MarketSide = z.infer<typeof marketSideSchema>;

export const marketOutcomeSchema = z.object({
  outcomeId: count,
  /** Its name within its question; null when the outcome is the market. */
  name: z.nullable(z.string()),
  /** The residual outcome of a question ("Other"). */
  fallback: z.boolean(),
  /** A named outcome already settled while its question is still listed. */
  settled: z.boolean(),
  contracts24h: nullableNumber,
  share: nullableNumber,
  /** Side 0 (`Yes` of a named outcome) then side 1. */
  sides: z.tuple([marketSideSchema, marketSideSchema]),
});
export type Hip4MarketOutcome = z.infer<typeof marketOutcomeSchema>;

export const marketOutcomesSchema = z.object({
  /** The most contracts first, the fallback last. */
  rows: z.array(marketOutcomeSchema),
  /** The outcome the page opens on. */
  leadOutcomeId: count,
  /** The sum of a question's prices, which last trades cannot give; null for an isolated outcome. */
  sum: z.nullable(z.object({ value: z.null(), reason: z.string() })),
});
export type Hip4MarketOutcomes = z.infer<typeof marketOutcomesSchema>;

export const marketRulesSchema = z.object({
  template: z.nullable(z.object({ id: z.string(), label: z.string() })),
  /** Third-party text, shown verbatim as plain text; null with `textReason`. */
  text: z.nullable(z.string()),
  textReason: z.nullable(z.string()),
  /**
   * When the template registry that worded `text` was read (hourly). It dates the rules only: the block's `readAt` is the
   * list's. Optional, so an API from before the field still fits.
   */
  templatesReadAt: z.optional(z.nullable(time)),
  /** The market's values as written. */
  raw: z.string(),
  times: z.array(z.object({ key: z.string(), label: z.string(), at: time })),
  /** The number the deployer wrote (nothing is computed from it); null with `feeScaleReason`. */
  feeScale: nullableNumber,
  feeScaleReason: z.nullable(z.string()),
});
export type Hip4MarketRules = z.infer<typeof marketRulesSchema>;

/** What a settled market no longer has. */
export const HIP4_GONE_FIGURES = ["rules", "sideNames", "deadline", "feeScale", "book", "contracts24h", "collateral", "rank", "lifeTrades", "lifeNotional", "lifeUsers"] as const;
export type Hip4GoneFigure = (typeof HIP4_GONE_FIGURES)[number];

export const marketResultSchema = z.object({
  /** The results of the market's outcomes, the lowest number first: the first side pays `fraction` USDC a contract, the second the rest. */
  rows: z.array(settledRowSchema),
  /** What a settled market no longer has; empty while the market is listed. */
  gone: z.array(z.object({ figure: z.string(), reason: z.string() })),
});
export type Hip4MarketResult = z.infer<typeof marketResultSchema>;

export const HIP4_MARKET_BLOCK_SCHEMAS = {
  head: blockSchema(marketHeadSchema),
  outcomes: blockSchema(marketOutcomesSchema),
  rules: blockSchema(marketRulesSchema),
  result: blockSchema(marketResultSchema),
} as const;

export const hip4MarketEnvelopeSchema = z.object({ asOf: asOfSchema, asked: marketRefSchema });

/** What `parseHip4Market` hands the page. */
export interface Hip4MarketPage extends z.infer<typeof hip4MarketEnvelopeSchema> {
  head: Block<Hip4MarketHead>;
  outcomes: Block<Hip4MarketOutcomes>;
  rules: Block<Hip4MarketRules>;
  result: Block<Hip4MarketResult>;
}

/** An answer of the route, or `known: false` when no market has this number (404) or the text cannot be one (400). */
export type Hip4MarketRead = { known: true; page: Hip4MarketPage } | { known: false; why: "unknown" | "not-an-id" };

/** One hour of the trades of a side coin: open time, first, highest, lowest and last price, contracts, trades. */
export const candleSchema = z.object({ t: time, o: z.number(), h: z.number(), l: z.number(), c: z.number(), v: z.number(), n: count });
export type Hip4Candle = z.infer<typeof candleSchema>;

export const candlesDataSchema = z.object({ rows: z.array(candleSchema) });

export const HIP4_CANDLES_BLOCK_SCHEMA = blockSchema(candlesDataSchema);

export const hip4CandlesEnvelopeSchema = z.object({
  market: marketRefSchema,
  outcomeId: count,
  coin: z.string(),
  interval: z.string(),
  windowMs: count,
});

/** What `parseHip4Candles` hands the page. */
export interface Hip4Candles extends z.infer<typeof hip4CandlesEnvelopeSchema> {
  candles: Block<z.infer<typeof candlesDataSchema>>;
}

/** `known: false`: the market does not list this outcome (404). */
export type Hip4CandlesRead = { known: true; answer: Hip4Candles } | { known: false };

/** The reasons of the page of one market that the page words; any other is shown as "not read". */
export const HIP4_MARKET_REASON = {
  marketUnknown: "HIP4_MARKET_UNKNOWN",
  outcomeUnknown: "HIP4_OUTCOME_UNKNOWN",
  noTradeSeen: "HIP4_NO_TRADE_SEEN",
  fillsFeedOff: "HIP4_FILLS_FEED_OFF",
  marketClosed: "HIP4_MARKET_CLOSED",
  outcomeSettled: "HIP4_OUTCOME_SETTLED",
  booksNotBuilt: "HIP4_BOOKS_NOT_BUILT",
  noTemplate: "HIP4_NO_TEMPLATE",
  templateNotRendered: "HIP4_TEMPLATE_NOT_RENDERED",
  noResult: "HIP4_NO_RESULT",
  marketSettled: "HIP4_MARKET_SETTLED",
  notKept: "HIP4_NOT_KEPT_AFTER_SETTLEMENT",
  notTraded: "HIP4_NOT_TRADED_AFTER_SETTLEMENT",
  lifeNotHeld: "HIP4_LIFE_FIGURES_NOT_HELD",
  candlesOff: "HIP4_CANDLES_OFF",
  candlesNotRead: "HIP4_CANDLES_NOT_READ",
  candlesStale: "HIP4_CANDLES_STALE",
  candlesFailed: "HIP4_CANDLES_FAILED",
  candlesSettled: "HIP4_CANDLES_NOT_SERVED_SETTLED",
} as const;
