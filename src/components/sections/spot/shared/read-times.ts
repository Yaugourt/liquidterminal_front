import type { Block } from "@/services/spot";

/** The read times of the blocks of an answer, by their names. A block not read has none. */
const readTimes = <K extends string>(data: Record<K, Block<unknown>>, blocks: readonly K[]): number[] => blocks.flatMap((name) => data[name].readAt ?? []);

/** The most recent read of a page: the top bar's "updated". Null when no block was read. */
export const newestRead = <K extends string>(data: Record<K, Block<unknown>>, blocks: readonly K[]): number | null => {
  const times = readTimes(data, blocks);
  return times.length > 0 ? Math.max(...times) : null;
};

/** The oldest read of a page: what its Report is dated by. Null when no block was read. */
export const oldestRead = <K extends string>(data: Record<K, Block<unknown>>, blocks: readonly K[]): number | null => {
  const times = readTimes(data, blocks);
  return times.length > 0 ? Math.min(...times) : null;
};
