import { absentBlock, CONTRACT_MISMATCH } from "./parse";
import { asOfSchema, withStoredChanges, type Block } from "./types";
import { DIRECTORY_BLOCK_SCHEMAS, PROJECT_PAGE_BLOCK_SCHEMAS, type ProjectPage, type ProjectsDirectory } from "./catalogue-types";
import * as z from "@/lib/zod-mini";

const envelopeSchema = z.object({ asOf: asOfSchema });
const mismatch = <T>(): Block<T> => ({ status: "unavailable", readAt: null, source: [], reasons: [CONTRACT_MISMATCH], data: null });

function readBlock<T>(schema: z.ZodMiniType<Block<T>>, value: unknown): Block<T> {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : mismatch<T>();
}

/** Reads the `data` of a `GET /projects/directory` answer; the list block that does not fit becomes unavailable. */
export function parseProjectsDirectory(raw: unknown): ProjectsDirectory {
  const envelope = envelopeSchema.parse(raw);
  const blocks = (raw ?? {}) as Record<string, unknown>;
  const list = readBlock(DIRECTORY_BLOCK_SCHEMAS.list, blocks.list);
  const { data } = list;
  return { ...envelope, list: data ? { ...list, data: { ...data, rows: data.rows.map((row) => ({ ...row, index: withStoredChanges(row.index, data.change7dTo) })) } } : list };
}

/** Reads the `data` of a `GET /projects/:slug` answer, each block on its own. */
export function parseProjectPage(raw: unknown): ProjectPage {
  const envelope = envelopeSchema.parse(raw);
  const blocks = (raw ?? {}) as Record<string, unknown>;
  const s = PROJECT_PAGE_BLOCK_SCHEMAS;
  const index = readBlock(s.index, blocks.index);
  return {
    ...envelope,
    facts: readBlock(s.facts, blocks.facts),
    index: index.data ? { ...index, data: { ...index.data, index: withStoredChanges(index.data.index, index.data.change7dTo) } } : index,
    neighbours: readBlock(s.neighbours, blocks.neighbours),
    peers: blocks.peers === undefined ? absentBlock() : readBlock(s.peers, blocks.peers),
    history: blocks.history === undefined ? absentBlock() : readBlock(s.history, blocks.history),
  };
}

