import type * as z from "@/lib/zod-mini";
import { PRIORITY_FEES_BLOCK_SCHEMAS, priorityFeesEnvelopeSchema, type Block, type PriorityFeesOverview } from "./types";

/** The reason of a block the back sent in a shape this version does not read: the panel says it cannot read it. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

/** Each block is read on its own: one block in an unknown shape does not take the page down. A body that is not an object throws. */
export function parsePriorityFeesOverview(raw: unknown): PriorityFeesOverview {
  priorityFeesEnvelopeSchema.parse(raw);
  const blocks = raw as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = PRIORITY_FEES_BLOCK_SCHEMAS;
  return {
    window24h: read(s.window24h, "window24h"),
    window7d: read(s.window7d, "window7d"),
    hourly: read(s.hourly, "hourly"),
    daily: read(s.daily, "daily"),
    payers24h: read(s.payers24h, "payers24h"),
    payers7d: read(s.payers7d, "payers7d"),
    fills: read(s.fills, "fills"),
    gossipLive: read(s.gossipLive, "gossipLive"),
    gossipCycles: read(s.gossipCycles, "gossipCycles"),
  };
}
