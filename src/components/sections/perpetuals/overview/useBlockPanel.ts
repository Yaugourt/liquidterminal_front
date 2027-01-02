"use client";

import type { Block, PerpsOverview } from "@/services/perps";
import type { ReadState } from "../shared/read";

/** What a read of the overview is, for the panels. */
export type OverviewRead = ReadState<PerpsOverview>;

/** The oldest read time of the answer's blocks: a page is as old as its oldest figure. Null before any answer. */
export function oldestReadAt(overview: PerpsOverview | null): number | null {
  if (!overview) return null;
  const blocks: Block<unknown>[] = [overview.ribbon, overview.moves, overview.funding, overview.largest, overview.categories, overview.dexes, overview.orderCost, overview.liquidations, overview.twapFlow, overview.revenue];
  const reads = blocks.map((block) => block.readAt).filter((readAt): readAt is number => readAt !== null);
  return reads.length > 0 ? Math.min(...reads) : null;
}

/** The newest read of the page's blocks, for the top bar's "updated": each panel shows its own read time and says when it is stale. */
export function newestReadAt(overview: PerpsOverview | null): number | null {
  if (!overview) return null;
  const blocks: Block<unknown>[] = [overview.ribbon, overview.moves, overview.funding, overview.largest, overview.categories, overview.dexes, overview.orderCost, overview.liquidations, overview.twapFlow, overview.revenue];
  const reads = blocks.map((block) => block.readAt).filter((readAt): readAt is number => readAt !== null);
  return reads.length > 0 ? Math.max(...reads) : null;
}
