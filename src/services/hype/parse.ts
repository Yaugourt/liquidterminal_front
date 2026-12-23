import type * as z from "@/lib/zod-mini";
import {
  HYPE_BUYBACKS_BLOCKS,
  HYPE_OVERVIEW_BLOCKS,
  HYPE_REVENUE_BLOCKS,
  HYPE_SUPPLY_BLOCKS,
  hypePageSchema,
  type HypeAnswer,
  type HypeBlock,
  type HypeBuybacks,
  type HypeOverview,
  type HypeRevenue,
  type HypeSupply,
} from "./types";

/** The reason of a block the back sent in a shape this version does not read: the panel says it cannot read it. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = (): HypeBlock<never> => ({ status: "unavailable", readAt: null, readTo: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

/**
 * Each block is read on its own: one block in an unknown shape does not take the page down, it becomes unavailable and is
 * named among the unavailable blocks of the page (so the page never says it is all fresh). A body without `page` throws.
 */
function parseAnswer<S extends Record<string, z.ZodMiniType>>(schemas: S, raw: unknown): HypeAnswer<S> {
  const body = raw as Record<string, unknown>;
  const page = hypePageSchema.parse(body?.page);
  const refused: string[] = [];
  const blocks = Object.fromEntries(
    Object.entries(schemas).map(([name, schema]) => {
      const parsed = schema.safeParse(body[name]);
      if (!parsed.success) refused.push(name);
      return [name, parsed.success ? parsed.data : mismatch()];
    })
  );
  const unavailableBlocks = [...new Set([...page.unavailableBlocks, ...refused])];
  return { page: { ...page, unavailableBlocks }, ...blocks } as HypeAnswer<S>;
}

export const parseHypeOverview = (raw: unknown): HypeOverview => parseAnswer(HYPE_OVERVIEW_BLOCKS, raw);
export const parseHypeSupply = (raw: unknown): HypeSupply => parseAnswer(HYPE_SUPPLY_BLOCKS, raw);
export const parseHypeBuybacks = (raw: unknown): HypeBuybacks => parseAnswer(HYPE_BUYBACKS_BLOCKS, raw);
export const parseHypeRevenue = (raw: unknown): HypeRevenue => parseAnswer(HYPE_REVENUE_BLOCKS, raw);
