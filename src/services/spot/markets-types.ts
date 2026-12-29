import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { spotPairShape } from "./types";

/**
 * Contract of `GET /spot/markets`: the front's own copy of the backend schemas (`src/contracts/spot/markets.ts` in the API
 * repo). `scripts/check-spot-contract.mjs` parses the recorded answers with it. Envelope, units and pair names are those
 * of the Overview (`types.ts`); spreads and costs are basis points of the mid price. A figure that cannot be known is
 * `null` with its reason beside it, never 0.
 */

const time = z.int();
const count = z.int();
const nullableNumber = z.nullable(z.number());

/** `glance`: `traded` and `idle` leave out the pairs of which nothing is known. */
export const spotMarketsGlanceSchema = z.object({
  pairs: z.object({ total: count, traded: count, idle: count, withPrice: count, withoutPrice: count }),
  volume24h: z.number(),
  largestPair: z.nullable(z.object({ ...spotPairShape, volume24h: z.number() })),
  /** The pairs with at least `minVolumeUsd` of volume in 24 hours. */
  large: z.object({ minVolumeUsd: z.number(), pairs: count, volume24h: z.number() }),
});
export type SpotMarketsGlance = z.infer<typeof spotMarketsGlanceSchema>;

/**
 * `days`: the volume of the whole market by complete UTC day, the oldest first: the pairs of `series` one by one (the
 * largest over all the days given, the largest first) and every other pair read summed in `rest`. The days are those of
 * the whole market only when `pairsRead` equals `pairsTotal`.
 */
export const spotMarketsDaysSchema = z.object({
  series: z.array(z.object(spotPairShape)),
  points: z.array(z.object({ at: time, series: z.array(z.number()), rest: z.number() })),
  restPairs: count,
  pairsRead: count,
  pairsTotal: count,
});
export type SpotMarketsDays = z.infer<typeof spotMarketsDaysSchema>;
export type SpotMarketsDayPoint = SpotMarketsDays["points"][number];

/**
 * `breadth`: per complete UTC day, the pairs with at least `minVolumeUsd` of volume and the share of the day's volume in
 * its `topPairs` largest pairs. Same days and pairs as `days`, so only the pairs listed today: one delisted since is
 * missing from the past. Both null on a day with no volume at all. With `pairsRead` under `pairsTotal`, a count is a
 * floor and a share is of the pairs read.
 */
export const spotMarketsBreadthSchema = z.object({
  minVolumeUsd: z.number(),
  topPairs: count,
  points: z.array(z.object({ at: time, pairsAbove: z.nullable(count), topShare: nullableNumber })),
  pairsRead: count,
  pairsTotal: count,
});
export type SpotMarketsBreadth = z.infer<typeof spotMarketsBreadthSchema>;
export type SpotMarketsBreadthPoint = SpotMarketsBreadth["points"][number];
/** Apart from `SPOT_MARKETS_BLOCK_SCHEMAS`: an older back does not send it, and its panel is then not drawn. */
export const spotMarketsBreadthBlockSchema = blockSchema(spotMarketsBreadthSchema);

const bracketRowSchema = z.object({ minUsd: z.number(), maxUsd: nullableNumber, pairs: count, volume24h: z.number(), share: nullableNumber });
export type SpotBracketRow = z.infer<typeof bracketRowSchema>;

/** `brackets`: the traded pairs by size of their volume of 24 hours, the largest first: `minUsd` <= volume < `maxUsd`. */
export const spotMarketsBracketsSchema = z.object({
  rows: z.array(bracketRowSchema),
  /** How many of the largest pairs make at least half of the volume; null without volume. */
  halfPairs: z.nullable(count),
  pricedNoTrade: count,
  /** Traded pairs in no bracket because their quote token has no price against USDC. */
  unpricedPairs: count,
});
export type SpotMarketsBrackets = z.infer<typeof spotMarketsBracketsSchema>;

/** Why a pair of the books panel has no figure from a book. */
export const SPOT_BOOK_REASONS = ["not_read", "read_failed", "no_two_sides"] as const;
export type SpotBookReason = (typeof SPOT_BOOK_REASONS)[number];

/** Why there is no cost of the order: the levels read do not hold it, or the whole side of the book holds less than it. */
export const SPOT_COST_REASONS = ["beyond_levels_read", "book_too_small"] as const;
export type SpotCostReason = (typeof SPOT_COST_REASONS)[number];

/**
 * What one order book gives. `depthUsd`: the dollars resting within the band of the mid, both sides; at least that when
 * `depthAtLeast`; a 0 says why in `depthReason`. `costBp` is the worse of `buyBp` and `sellBp`, null when a side cannot
 * absorb the order.
 */
export const bookFiguresShape = {
  spreadBp: nullableNumber,
  depthUsd: nullableNumber,
  depthAtLeast: z.boolean(),
  depthReason: z.nullable(z.literal("no_order_in_band")),
  buyBp: nullableNumber,
  sellBp: nullableNumber,
  costBp: nullableNumber,
  costReason: z.nullable(z.enum(SPOT_COST_REASONS)),
};

const bookRowSchema = z.object({
  ...spotPairShape,
  bridged: z.nullable(z.boolean()),
  volume24h: z.number(),
  readAt: z.nullable(time),
  source: z.nullable(z.enum(["hyperliquid", "hypedexer"])),
  /** Why the figures are all null; null when they come from a book. */
  reason: z.nullable(z.enum(SPOT_BOOK_REASONS)),
  ...bookFiguresShape,
});
export type SpotBookRow = z.infer<typeof bookRowSchema>;

const spreadOfPairSchema = z.nullable(z.object({ ...spotPairShape, spreadBp: z.number() }));

/** `books`: the order books of the pairs with the most volume, the most traded first. `rules`: what the figures are made with. */
export const spotMarketsBooksSchema = z.object({
  rules: z.object({ pairs: count, levels: count, orderUsd: z.number(), bandBp: z.number(), tightBp: z.number(), everyMs: z.int() }),
  rows: z.array(bookRowSchema),
  summary: z.object({
    pairsRead: count,
    volume24h: z.number(),
    shareOfSpot: nullableNumber,
    tight: z.object({ pairs: count, volume24h: z.number(), share: nullableNumber }),
    cannotAbsorb: count,
    tightest: spreadOfPairSchema,
    widest: spreadOfPairSchema,
    /** The oldest and the newest read among the books shown. */
    readFrom: z.nullable(time),
    readTo: z.nullable(time),
  }),
});
export type SpotMarketsBooks = z.infer<typeof spotMarketsBooksSchema>;

/** Why a pair has no price, no change over 24 hours, no volume in dollars. */
export const SPOT_PAIR_PRICE_REASONS = ["no_context", "no_mid"] as const;
export const SPOT_PAIR_CHANGE_REASONS = ["no_context", "no_trade", "no_previous_price"] as const;
export const SPOT_PAIR_VOLUME_REASONS = ["no_context", "unpriced_quote"] as const;

/**
 * One pair of the directory. `price` is the mid of its book, in the quote token; `change24h` the mark price against the
 * mark price 24 hours before, for a traded pair; `fullName` the longer name Hyperliquid gives the base token.
 */
const pairRowSchema = z.object({
  ...spotPairShape,
  fullName: z.nullable(z.string()),
  bridged: z.nullable(z.boolean()),
  traded: z.nullable(z.boolean()),
  price: nullableNumber,
  priceReason: z.nullable(z.enum(SPOT_PAIR_PRICE_REASONS)),
  change24h: nullableNumber,
  changeReason: z.nullable(z.enum(SPOT_PAIR_CHANGE_REASONS)),
  volume24h: nullableNumber,
  volumeReason: z.nullable(z.enum(SPOT_PAIR_VOLUME_REASONS)),
  share: nullableNumber,
});
export type SpotPairRow = z.infer<typeof pairRowSchema>;

/** `pairs`: every listed pair, the most traded first. */
export const spotMarketsPairsSchema = z.object({ rows: z.array(pairRowSchema) });
export type SpotMarketsPairs = z.infer<typeof spotMarketsPairsSchema>;

export const SPOT_MARKETS_BLOCK_SCHEMAS = {
  glance: blockSchema(spotMarketsGlanceSchema),
  days: blockSchema(spotMarketsDaysSchema),
  brackets: blockSchema(spotMarketsBracketsSchema),
  books: blockSchema(spotMarketsBooksSchema),
  pairs: blockSchema(spotMarketsPairsSchema),
} as const;

/** The part of the answer that must be right for it to be read at all. */
export const spotMarketsEnvelopeSchema = z.object({ asOf: time });

/** What `parseSpotMarkets` hands the page. */
export interface SpotMarkets {
  /** When the answer was built. */
  asOf: number;
  glance: Block<SpotMarketsGlance>;
  days: Block<SpotMarketsDays>;
  /** Absent from an older back. */
  breadth?: Block<SpotMarketsBreadth>;
  brackets: Block<SpotMarketsBrackets>;
  books: Block<SpotMarketsBooks>;
  pairs: Block<SpotMarketsPairs>;
}
