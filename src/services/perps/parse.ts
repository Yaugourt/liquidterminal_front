import type * as z from "@/lib/zod-mini";
import { OVERVIEW_BLOCK_SCHEMAS, overviewEnvelopeSchema, type Block, type PerpsOverview } from "./types";

/**
 * Reasons given to a block whose data does not fit the contract. The panel
 * reads it as an unavailable block: it shows its error state with a retry,
 * and the other panels are not touched.
 */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

/**
 * Reads the `data` of a `GET /perps/overview` answer. The envelope (`updatedAt`,
 * `seq`) must be right or this throws; each block is checked on its own, and a
 * block that does not fit the contract becomes an unavailable one instead of
 * failing the whole page.
 */
export function parseOverview(raw: unknown): PerpsOverview {
  const envelope = overviewEnvelopeSchema.parse(raw);
  const blocks = (raw ?? {}) as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = OVERVIEW_BLOCK_SCHEMAS;
  return {
    ...envelope,
    ribbon: read(s.ribbon, "ribbon"),
    moves: read(s.moves, "moves"),
    funding: read(s.funding, "funding"),
    largest: read(s.largest, "largest"),
    categories: read(s.categories, "categories"),
    dexes: read(s.dexes, "dexes"),
    orderCost: read(s.orderCost, "orderCost"),
    liquidations: read(s.liquidations, "liquidations"),
    twapFlow: read(s.twapFlow, "twapFlow"),
    revenue: read(s.revenue, "revenue"),
  };
}
