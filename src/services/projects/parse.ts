import type * as z from "@/lib/zod-mini";
import { PROJECTS_OVERVIEW_BLOCK_SCHEMAS, projectsOverviewEnvelopeSchema, type Block, type ProjectsOverview } from "./types";

/** Reason given to a block whose data does not fit the contract: the panel reads it as an unavailable block, the others are not touched. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

/** A block the answer does not carry: the back is from before it was added. Nothing to retry, and nothing to report. */
export const absentBlock = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [], data: null });
const mismatch = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

/**
 * Reads the `data` of a `GET /projects/overview` answer. The envelope (`asOf`) must be right or this throws; each block
 * is checked on its own, and one that does not fit becomes an unavailable block instead of failing the whole page.
 */
export function parseProjectsOverview(raw: unknown): ProjectsOverview {
  const envelope = projectsOverviewEnvelopeSchema.parse(raw);
  const blocks = (raw ?? {}) as Record<string, unknown>;
  const read = <T>(schema: z.ZodMiniType<Block<T>>, key: string): Block<T> => {
    const parsed = schema.safeParse(blocks[key]);
    return parsed.success ? parsed.data : mismatch<T>();
  };
  const s = PROJECTS_OVERVIEW_BLOCK_SCHEMAS;
  return { ...envelope, glance: read(s.glance, "glance"), byCategory: read(s.byCategory, "byCategory"), batches: read(s.batches, "batches"), byValue: read(s.byValue, "byValue"), moves: read(s.moves, "moves"), history: blocks.history === undefined ? absentBlock() : read(s.history, "history") };
}
