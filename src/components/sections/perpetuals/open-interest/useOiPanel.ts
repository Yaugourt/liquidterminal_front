"use client";

import type { SourceId } from "@/components/socle/sources";
import type { Block, PerpsOi } from "@/services/perps";
import type { BlockPanelProps, ReadState } from "../shared/read";
import { historyIsWarming } from "./model";
import { useBlockPanel, type BlockPanelOptions } from "../shared/useBlockPanel";

/** What a read of the Open interest route is, for the panels. */
export type OiRead = ReadState<PerpsOi>;

/** Every block of `GET /perps/oi` is built from Hyperliquid's market contexts, the changes from our hourly table. */
const LIVE: readonly SourceId[] = ["hyperliquid"];

/** The panel props of one block of the Open interest answer (its own status, read time and retry). */
export function useOiPanel<T>(read: OiRead, pick: (answer: PerpsOi) => Block<T>, options: Omit<BlockPanelOptions<T>, "expected"> = {}): BlockPanelProps {
  return useBlockPanel(read, pick, { expected: LIVE, ...options });
}

/**
 * The panel props of a block that needs the hourly table (the movers). While the table is being built the block is
 * `unavailable` for a known reason: the panel is then an empty panel that says so, not a failure with a Retry, and
 * the live panels around it stay complete.
 */
export function useOiHistoryBlockPanel<T>(read: OiRead, pick: (answer: PerpsOi) => Block<T>, options: Omit<BlockPanelOptions<T>, "expected"> = {}): BlockPanelProps & { emptyLabel?: string } {
  const state = useOiPanel(read, pick, options);
  const block = read.data ? pick(read.data) : null;
  return block && block.status === "unavailable" && historyIsWarming(block.reasons) ? { ...state, status: "empty", emptyLabel: "Building the history" } : state;
}
