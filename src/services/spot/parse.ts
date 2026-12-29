import type * as z from "@/lib/zod-mini";
import { SPOT_LAUNCHES_BLOCK_SCHEMAS, spotLaunchesEnvelopeSchema, type SpotLaunches } from "./launches-types";
import { SPOT_MARKETS_BLOCK_SCHEMAS, spotMarketsBreadthBlockSchema, spotMarketsEnvelopeSchema, type SpotMarkets } from "./markets-types";
import { SPOT_ORDER_FLOW_BLOCK_SCHEMAS, spotOrderFlowEnvelopeSchema, type SpotOrderFlow } from "./order-flow-types";
import { SPOT_TOKEN_BLOCK_SCHEMAS, spotCandlesBlockSchema, spotTokenCandlesEnvelopeSchema, spotTokenPageEnvelopeSchema, type SpotTokenCandles, type SpotTokenPage } from "./token-types";
import { SPOT_TOKENS_BLOCK_SCHEMAS, spotTokensEnvelopeSchema, type SpotTokensAnswer } from "./tokens-types";
import { SPOT_OVERVIEW_BLOCK_SCHEMAS, spotOverviewEnvelopeSchema, type Block, type SpotOverview } from "./types";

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
 * Reads the `data` of a `GET /spot/overview` answer. The envelope (`asOf`) must be right or this throws; each block is
 * checked on its own, and a block that does not fit the contract becomes an unavailable one (reason `CONTRACT_MISMATCH`)
 * instead of failing the whole page.
 */
export function parseSpotOverview(raw: unknown): SpotOverview {
  const envelope = spotOverviewEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = SPOT_OVERVIEW_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    fees: read(s.fees, "fees"),
    days: read(s.days, "days"),
    movers: read(s.movers, "movers"),
    tokens: read(s.tokens, "tokens"),
    quotes: read(s.quotes, "quotes"),
    bridged: read(s.bridged, "bridged"),
    deploys: read(s.deploys, "deploys"),
    auction: read(s.auction, "auction"),
  };
}

/**
 * Reads the `data` of a `GET /spot/markets` answer, block by block, as `parseSpotOverview` does. `breadth` is left out
 * when the back does not send it.
 */
export function parseSpotMarkets(raw: unknown): SpotMarkets {
  const envelope = spotMarketsEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = SPOT_MARKETS_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    days: read(s.days, "days"),
    ...((raw as Record<string, unknown>).breadth === undefined ? {} : { breadth: read(spotMarketsBreadthBlockSchema, "breadth") }),
    brackets: read(s.brackets, "brackets"),
    books: read(s.books, "books"),
    pairs: read(s.pairs, "pairs"),
  };
}

/** Reads the `data` of a `GET /spot/tokens` answer, block by block, as `parseSpotOverview` does. */
export function parseSpotTokens(raw: unknown): SpotTokensAnswer {
  const envelope = spotTokensEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = SPOT_TOKENS_BLOCK_SCHEMAS;
  return {
    ...envelope,
    glance: read(s.glance, "glance"),
    tokens: read(s.tokens, "tokens"),
    bridged: read(s.bridged, "bridged"),
    deployers: read(s.deployers, "deployers"),
    basis: read(s.basis, "basis"),
  };
}

/** Reads the `data` of a `GET /spot/token/:index` answer, block by block, as `parseSpotOverview` does. */
export function parseSpotToken(raw: unknown): SpotTokenPage {
  const envelope = spotTokenPageEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = SPOT_TOKEN_BLOCK_SCHEMAS;
  return {
    ...envelope,
    head: read(s.head, "head"),
    pairs: read(s.pairs, "pairs"),
    quoteOf: read(s.quoteOf, "quoteOf"),
    trades: read(s.trades, "trades"),
    supply: read(s.supply, "supply"),
    origin: read(s.origin, "origin"),
    perp: read(s.perp, "perp"),
  };
}

/** Reads the `data` of a `GET /spot/token/:index/candles` answer: the pair asked for, and one block of candles. */
export function parseSpotCandles(raw: unknown): SpotTokenCandles {
  const envelope = spotTokenCandlesEnvelopeSchema.parse(raw);
  return { ...envelope, candles: blockReader(raw)(spotCandlesBlockSchema, "candles") };
}

/** Reads the `data` of a `GET /spot/launches` answer, block by block, as `parseSpotOverview` does. */
export function parseSpotLaunches(raw: unknown): SpotLaunches {
  const envelope = spotLaunchesEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = SPOT_LAUNCHES_BLOCK_SCHEMAS;
  return {
    ...envelope,
    auction: read(s.auction, "auction"),
    slots: read(s.slots, "slots"),
    paid: read(s.paid, "paid"),
    months: read(s.months, "months"),
    bands: read(s.bands, "bands"),
    outcomes: read(s.outcomes, "outcomes"),
    refused: read(s.refused, "refused"),
    unpaired: read(s.unpaired, "unpaired"),
    sales: read(s.sales, "sales"),
  };
}

/** Reads the `data` of a `GET /spot/order-flow` answer, block by block, as `parseSpotOverview` does. */
export function parseSpotOrderFlow(raw: unknown): SpotOrderFlow {
  const envelope = spotOrderFlowEnvelopeSchema.parse(raw);
  const read = blockReader(raw);
  const s = SPOT_ORDER_FLOW_BLOCK_SCHEMAS;
  return {
    ...envelope,
    summary: read(s.summary, "summary"),
    pairs: read(s.pairs, "pairs"),
    statuses: read(s.statuses, "statuses"),
    orders: read(s.orders, "orders"),
    large: read(s.large, "large"),
    latest: read(s.latest, "latest"),
  };
}
