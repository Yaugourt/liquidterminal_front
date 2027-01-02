import type * as z from "@/lib/zod-mini";
import {
  flowsHistorySchema,
  identitySchema,
  STABLE_FLOWS_BLOCKS,
  STABLE_OVERVIEW_BLOCKS,
  STABLE_PEG_BLOCKS,
  STABLE_SUPPLY_BLOCKS,
  STABLE_YIELD_BLOCKS,
  STABLECOIN_BLOCKS,
  STABLECOIN_OPTIONAL_BLOCKS,
  stablePageSchema,
  topHoldersReasonSchema,
  type FlowsHistory,
  type StableAnswer,
  type StableBlock,
  type Stablecoin,
  type StableFlows,
  type StableOverview,
  type StablePeg,
  type StableReserveYield,
  type StableSupply,
} from "./types";

/** The reason of a block the back sent in a shape this version does not read: the panel says it cannot read it. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = (): StableBlock<never> => ({ status: "unavailable", readAt: null, readTo: null, reasons: [CONTRACT_MISMATCH], data: null });

/**
 * Each block is read on its own: one block in an unknown shape does not take the page down, it becomes unavailable and is
 * named among the unavailable blocks of the page. A block of `optional` may be null: it does not apply. A body without
 * `page` throws.
 */
function parseAnswer<S extends Record<string, z.ZodMiniType>>(schemas: S, raw: unknown, optional: readonly string[] = []): StableAnswer<S> {
  const body = raw as Record<string, unknown>;
  const page = stablePageSchema.parse(body?.page);
  const refused: string[] = [];
  const blocks = Object.fromEntries(
    Object.entries(schemas).map(([name, schema]) => {
      if (body[name] === null && optional.includes(name)) return [name, null];
      const parsed = schema.safeParse(body[name]);
      if (!parsed.success) refused.push(name);
      return [name, parsed.success ? parsed.data : mismatch()];
    })
  );
  const unavailableBlocks = [...new Set([...page.unavailableBlocks, ...refused])];
  return { page: { ...page, unavailableBlocks }, ...blocks } as StableAnswer<S>;
}

export const parseStableOverview = (raw: unknown): StableOverview => parseAnswer(STABLE_OVERVIEW_BLOCKS, raw);
export const parseStableSupply = (raw: unknown): StableSupply => parseAnswer(STABLE_SUPPLY_BLOCKS, raw);
export const parseStablePeg = (raw: unknown): StablePeg => parseAnswer(STABLE_PEG_BLOCKS, raw);
export const parseStableFlows = (raw: unknown): StableFlows => parseAnswer(STABLE_FLOWS_BLOCKS, raw);
export const parseStableReserveYield = (raw: unknown): StableReserveYield => parseAnswer(STABLE_YIELD_BLOCKS, raw);
export function parseStablecoin(raw: unknown): Stablecoin {
  const answer = parseAnswer({ ...STABLECOIN_BLOCKS, ...STABLECOIN_OPTIONAL_BLOCKS }, raw, Object.keys(STABLECOIN_OPTIONAL_BLOCKS));
  const body = raw as { identity?: unknown; topHoldersReason?: unknown };
  return { ...answer, identity: identitySchema.parse(body.identity), topHoldersReason: topHoldersReasonSchema.parse(body.topHoldersReason) } as Stablecoin;
}

/** One block alone: in an unknown shape it is unavailable, like a block of a page. */
export function parseFlowsHistory(raw: unknown): StableBlock<FlowsHistory> {
  const parsed = flowsHistorySchema.safeParse(raw);
  return parsed.success ? parsed.data : mismatch();
}
