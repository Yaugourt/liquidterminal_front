import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { bookFiguresShape, SPOT_BOOK_REASONS, SPOT_PAIR_CHANGE_REASONS, SPOT_PAIR_PRICE_REASONS, SPOT_PAIR_VOLUME_REASONS } from "./markets-types";
import { SPOT_DEPLOYER_REASONS, SPOT_TOKEN_PRICE_REASONS, SPOT_TOKEN_SUPPLY_REASONS, SPOT_TOKEN_VOLUME_REASONS } from "./tokens-types";
import { spotMarketCapSchema, spotPairShape, spotTokenRefSchema } from "./types";

/**
 * Contract of `GET /spot/token/:index` and `GET /spot/token/:index/candles`: the front's own copy of the backend schemas
 * (`src/contracts/spot/token.ts` in the API repo). `scripts/check-spot-contract.mjs` parses the recorded answers with it.
 * Envelope, units and the market cap rule are those of the other routes of the section. A figure that cannot be known is
 * `null` with its reason beside it, never 0.
 *
 * The order book is not here (the page follows the public `/ws` `l4book` of the pair), nor the holders
 * (`GET /market/holders/:token` with `head.holdersName`).
 */

const time = z.int();
const count = z.int();
const nullableNumber = z.nullable(z.number());

/**
 * `head`: who the token is and what it weighs. `pair` is the coin of its most traded pair as base (null when it is the
 * base of none). `price` is in US dollars, from its USDC pair; `volume24h` adds every pair it is the base of.
 * `holdersName` is the name to ask the holder list with, null when two listed tokens share it.
 */
export const spotTokenHeadSchema = z.object({
  token: spotTokenRefSchema,
  tokenId: z.string(),
  fullName: z.nullable(z.string()),
  bridged: z.nullable(z.boolean()),
  canonical: z.boolean(),
  placeholderSupply: z.boolean(),
  /** Where the token crosses to HyperEVM: a balance held there is the token's reserve, not a person's. */
  systemAddress: z.string(),
  holdersName: z.nullable(z.string()),
  basePairs: count,
  quotePairs: count,
  pair: z.nullable(z.string()),
  price: nullableNumber,
  priceReason: z.nullable(z.enum(SPOT_TOKEN_PRICE_REASONS)),
  volume24h: nullableNumber,
  volumeReason: z.nullable(z.enum(SPOT_TOKEN_VOLUME_REASONS)),
  marketCap: spotMarketCapSchema,
});
export type SpotTokenHead = z.infer<typeof spotTokenHeadSchema>;

/** What the books copy of `GET /spot/markets` gives of one pair; `not_read` outside the pairs read, every figure null. */
const tokenBookSchema = z.object({
  readAt: z.nullable(time),
  source: z.nullable(z.enum(["hyperliquid", "hypedexer"])),
  reason: z.nullable(z.enum(SPOT_BOOK_REASONS)),
  ...bookFiguresShape,
});
export type SpotTokenBook = z.infer<typeof tokenBookSchema>;

/**
 * One pair with the token as base. `price` and `volumeQuote` are in the quote token; `shareOfToken` is its part of the
 * token's volume; `thin` marks a pair under `rules.thinShare` of it or under `rules.thinVolumeUsd` in 24 hours.
 */
const tokenPairSchema = z.object({
  ...spotPairShape,
  price: nullableNumber,
  priceReason: z.nullable(z.enum(SPOT_PAIR_PRICE_REASONS)),
  change24h: nullableNumber,
  changeReason: z.nullable(z.enum(SPOT_PAIR_CHANGE_REASONS)),
  volumeQuote: nullableNumber,
  volume24h: nullableNumber,
  volumeReason: z.nullable(z.enum(SPOT_PAIR_VOLUME_REASONS)),
  shareOfToken: nullableNumber,
  thin: z.nullable(z.boolean()),
  /** The quote token in US dollars, what the dollar value of a trade is made with. */
  quoteUsd: nullableNumber,
  book: tokenBookSchema,
});
export type SpotTokenPair = z.infer<typeof tokenPairSchema>;

/** `pairs`: the pairs the token is the base of, the most traded first; empty when it is the base of none. */
export const spotTokenPairsSchema = z.object({
  rules: z.object({ thinShare: z.number(), thinVolumeUsd: z.number(), orderUsd: z.number(), bandBp: z.number(), booksRead: count }),
  rows: z.array(tokenPairSchema),
});
export type SpotTokenPairs = z.infer<typeof spotTokenPairsSchema>;

/** `quoteOf`: the pairs the token is the quote of; only those with the most volume are listed. */
export const spotTokenQuoteOfSchema = z.object({
  pairs: count,
  traded: count,
  volume24h: z.number(),
  rows: z.array(z.object({ ...spotPairShape, volume24h: nullableNumber, share: nullableNumber })),
});
export type SpotTokenQuoteOf = z.infer<typeof spotTokenQuoteOfSchema>;

/** A trade: `side` is the side that took liquidity, null when not known; `valueUsd` at the quote's price now. */
const tokenTradeSchema = z.object({
  tid: z.number(),
  time,
  side: z.nullable(z.enum(["B", "A"])),
  px: z.number(),
  sz: z.number(),
  valueUsd: nullableNumber,
});
export type SpotTokenTrade = z.infer<typeof tokenTradeSchema>;

/**
 * `trades`: the latest trades of each pair, the newest first, as the live fills gave them since `since`. `holes` are the
 * latest times they were not listened to (`to` null: still not): a trade of then is missing.
 */
export const spotTokenTradesSchema = z.object({
  perPair: count,
  rows: z.array(z.object({ coin: z.string(), trades: z.array(tokenTradeSchema) })),
  since: time,
  listening: z.boolean(),
  holes: z.array(z.object({ from: time, to: z.nullable(time) })),
});
export type SpotTokenTrades = z.infer<typeof spotTokenTradesSchema>;

/**
 * `supply`: what exists and what circulates, in the token. `max`, `total` and `futureEmissions` are those of the token's
 * details, read at `detailsReadAt`. `maxSupplyNotSet`: the details give a maximum of 0, which means no maximum.
 */
export const spotTokenSupplySchema = z.object({
  circulating: nullableNumber,
  circulatingReason: z.nullable(z.enum([...SPOT_TOKEN_SUPPLY_REASONS, "details_unread"])),
  circulatingFrom: z.nullable(z.enum(["market", "details"])),
  max: nullableNumber,
  total: nullableNumber,
  futureEmissions: nullableNumber,
  maxSupplyNotSet: z.nullable(z.boolean()),
  detailsReadAt: z.nullable(time),
});
export type SpotTokenSupply = z.infer<typeof spotTokenSupplySchema>;

/**
 * `origin`: where the token came from. `from` says what the deployer and the date were read in: the token's details, or
 * the past sale of its deploy slot. `deployGas` is in USDC before the HYPE auctions, in HYPE since.
 */
export const spotTokenOriginSchema = z.object({
  from: z.nullable(z.enum(["details", "sale"])),
  deployer: z.nullable(z.string()),
  deployerReason: z.nullable(z.enum(SPOT_DEPLOYER_REASONS)),
  deployedAt: z.nullable(time),
  /** Given while the token is under 60 days old. */
  ageDays: z.nullable(count),
  deployGas: nullableNumber,
  deployGasUnit: z.nullable(z.enum(["HYPE", "USDC"])),
  genesisAddresses: z.nullable(count),
  /** Share of the token's trading fees that goes to its deployer. */
  feeShare: nullableNumber,
  evmContract: z.nullable(z.string()),
  bridged: z.nullable(z.boolean()),
});
export type SpotTokenOrigin = z.infer<typeof spotTokenOriginSchema>;

/**
 * `perp`: the perpetual of the same name or of the asset a Unit token mirrors, null when there is none. `gap` is the mid
 * of the token's USDC pair over the perpetual's mid, less 1, given only up to `maxGap`: past it the two are not compared.
 */
export const spotTokenPerpSchema = z.object({
  perp: z.nullable(
    z.object({
      coin: z.string(),
      match: z.enum(["name", "unit"]),
      delisted: z.boolean(),
      maxLeverage: nullableNumber,
      perpMid: nullableNumber,
      perpAt: time,
      spotPair: z.nullable(z.string()),
      spotMid: nullableNumber,
      spotAt: time,
      gap: nullableNumber,
      gapReason: z.nullable(z.enum(["no_spot_price", "no_perp_price", "delisted", "above_limit"])),
    })
  ),
  maxGap: z.number(),
});
export type SpotTokenPerp = z.infer<typeof spotTokenPerpSchema>;

export const spotTokenPageEnvelopeSchema = z.object({ asOf: time });

export const SPOT_TOKEN_BLOCK_SCHEMAS = {
  head: blockSchema(spotTokenHeadSchema),
  pairs: blockSchema(spotTokenPairsSchema),
  quoteOf: blockSchema(spotTokenQuoteOfSchema),
  trades: blockSchema(spotTokenTradesSchema),
  supply: blockSchema(spotTokenSupplySchema),
  origin: blockSchema(spotTokenOriginSchema),
  perp: blockSchema(spotTokenPerpSchema),
} as const;

/** The page of one token. */
export interface SpotTokenPage {
  asOf: number;
  head: Block<SpotTokenHead>;
  pairs: Block<SpotTokenPairs>;
  quoteOf: Block<SpotTokenQuoteOf>;
  trades: Block<SpotTokenTrades>;
  supply: Block<SpotTokenSupply>;
  origin: Block<SpotTokenOrigin>;
  perp: Block<SpotTokenPerp>;
}

export const SPOT_CANDLE_INTERVALS = ["1h", "1d"] as const;
export type SpotCandleInterval = (typeof SPOT_CANDLE_INTERVALS)[number];

/** One candle: open time, first, highest, lowest and last price in the quote token, volume in the base token, trades. */
const candleSchema = z.object({ t: time, o: z.number(), h: z.number(), l: z.number(), c: z.number(), v: z.number(), n: count });
export type SpotCandle = z.infer<typeof candleSchema>;

export const spotTokenCandlesEnvelopeSchema = z.object({
  token: spotTokenRefSchema,
  pair: z.object(spotPairShape),
  interval: z.enum(SPOT_CANDLE_INTERVALS),
  /** How far back the candles go. */
  windowMs: count,
});

export const spotCandlesBlockSchema = blockSchema(z.object({ rows: z.array(candleSchema) }));

export interface SpotTokenCandles {
  token: z.infer<typeof spotTokenRefSchema>;
  pair: { coin: string; name: string; base: z.infer<typeof spotTokenRefSchema>; quote: z.infer<typeof spotTokenRefSchema> };
  interval: SpotCandleInterval;
  windowMs: number;
  candles: Block<{ rows: SpotCandle[] }>;
}

/** What asking for a token can come back with: its page, or why there is none at this number. */
export type SpotTokenRead = { known: true; page: SpotTokenPage } | { known: false; why: "unknown" | "bad" };
/** The candles of a pair, or a pair the token no longer has. */
export type SpotCandlesRead = { known: true; answer: SpotTokenCandles } | { known: false };

/** The codes of the back that the page reads. */
export const SPOT_TOKEN_CODE = {
  unknown: "SPOT_TOKEN_UNKNOWN",
  candlesNotRead: "SPOT_CANDLES_NOT_READ",
  candlesFailed: "SPOT_CANDLES_FAILED",
  candlesOff: "SPOT_CANDLES_OFF",
  booksOff: "SPOT_BOOKS_OFF",
  fillsOff: "SPOT_FILLS_OFF",
} as const;
