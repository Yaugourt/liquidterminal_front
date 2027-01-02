import type * as z from "@/lib/zod-mini";
import {
  FLOWS_BLOCKS,
  OVERVIEW_BLOCKS,
  queueHistorySchema,
  SET_BLOCKS,
  STAKERS_BLOCKS,
  VALIDATOR_BLOCKS,
  validatorsPageSchema,
  type QueueHistory,
  type ValidatorDetails,
  type ValidatorsAnswer,
  type ValidatorsBlock,
  type ValidatorsFlows,
  type ValidatorsOverview,
  type ValidatorsSet,
  type ValidatorsStakers,
} from "./types";

/** The reason of a block the back sent in a shape this version does not read: the panel says it cannot read it. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = (): ValidatorsBlock<never> => ({ status: "unavailable", readAt: null, readTo: null, reasons: [CONTRACT_MISMATCH], data: null });

/**
 * Each block is read on its own: one block in an unknown shape does not take the page down, it becomes unavailable and is
 * named among the unavailable blocks of the page. A body without `page` throws.
 */
function parseAnswer<S extends Record<string, z.ZodMiniType>>(schemas: S, raw: unknown): ValidatorsAnswer<S> {
  const body = raw as Record<string, unknown>;
  const page = validatorsPageSchema.parse(body?.page);
  const refused: string[] = [];
  const blocks = Object.fromEntries(
    Object.entries(schemas).map(([name, schema]) => {
      const parsed = schema.safeParse(body[name]);
      if (!parsed.success) refused.push(name);
      return [name, parsed.success ? parsed.data : mismatch()];
    })
  );
  return { page: { ...page, unavailableBlocks: [...new Set([...page.unavailableBlocks, ...refused])] }, ...blocks } as ValidatorsAnswer<S>;
}

export const parseOverview = (raw: unknown): ValidatorsOverview => parseAnswer(OVERVIEW_BLOCKS, raw);
export const parseSet = (raw: unknown): ValidatorsSet => parseAnswer(SET_BLOCKS, raw);
export const parseStakers = (raw: unknown): ValidatorsStakers => parseAnswer(STAKERS_BLOCKS, raw);
export const parseFlows = (raw: unknown): ValidatorsFlows => parseAnswer(FLOWS_BLOCKS, raw);
export const parseValidator = (raw: unknown): ValidatorDetails => parseAnswer(VALIDATOR_BLOCKS, raw);

/** One block alone: in an unknown shape it is unavailable, like a block of a page. */
export function parseQueueHistory(raw: unknown): ValidatorsBlock<QueueHistory> {
  const parsed = queueHistorySchema.safeParse(raw);
  return parsed.success ? parsed.data : mismatch();
}
