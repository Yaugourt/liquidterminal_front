import type { HypeBlock, HypePage } from "@/services/hype";

/* Whether a HYPE page may still pass for fresh. */

/** Blocks the back reads once a day by design: a reading of yesterday is on schedule, until the back calls it stale. */
const DAILY_BLOCKS: ReadonlySet<string> = new Set(["launch"]);

export interface FreshnessReading {
  block: string | null;
  at: number | null;
}

/** The oldest reading the page is judged on, and the one its top bar may print: a block read once a day and on schedule is left out. */
export function freshnessReading(answer: { page: HypePage }): FreshnessReading {
  const { page } = answer;
  const blocks = answer as unknown as Record<string, HypeBlock<unknown> | undefined>;
  const onSchedule = (name: string) => DAILY_BLOCKS.has(name) && blocks[name]?.status !== "stale";
  if (page.oldestBlock === null || !onSchedule(page.oldestBlock)) return { block: page.oldestBlock, at: page.oldestReadAt };
  let oldest: FreshnessReading = { block: null, at: null };
  for (const [name, block] of Object.entries(blocks)) {
    if (name === "page" || onSchedule(name) || !block || block.data === null || block.readAt === null) continue;
    if (oldest.at === null || block.readAt < oldest.at) oldest = { block: name, at: block.readAt };
  }
  return oldest;
}

/** True when the top bar may say "updated": nothing stale, nothing missing, no failed refresh, and the oldest reading is of the current UTC day (the bar prints an hour without its day, so an older one would pass for today). */
export function mayClaimFresh(answer: { page: HypePage }, refreshFailed: boolean, now: number): boolean {
  const { page } = answer;
  const { at } = freshnessReading(answer);
  if (refreshFailed || page.stale || page.unavailableBlocks.length > 0 || at === null) return false;
  const day = (ms: number) => Math.floor(ms / 86_400_000);
  return day(at) === day(now);
}
