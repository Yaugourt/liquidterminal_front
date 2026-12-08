"use client";

import type { Block, PerpsFunding } from "@/services/perps";
import type { SourceId } from "@/components/socle/sources";
import type { BlockPanelProps, ReadState } from "../shared/read";
import { useBlockPanel, type BlockPanelOptions } from "../shared/useBlockPanel";
import { historyIsWarming } from "./model";

/** What a read of the Funding route is, for the panels. */
export type FundingRead = ReadState<PerpsFunding>;

/** The live blocks come from Hyperliquid's market contexts. */
const LIVE: readonly SourceId[] = ["hyperliquid"];
/** The history blocks are our own hourly table, with the markets named from Hyperliquid. */
const HISTORY: readonly SourceId[] = ["hyperliquid", "liquidterminal"];

/** The panel props of one live block of the Funding answer. */
export function useFundingPanel<T>(read: FundingRead, pick: (answer: PerpsFunding) => Block<T>, options: Omit<BlockPanelOptions<T>, "expected"> = {}): BlockPanelProps {
  return useBlockPanel(read, pick, { expected: LIVE, ...options });
}

/**
 * The panel props of one history block (sign changes, averages, the heat grid), of the Funding answer or of the
 * heat read. While the hourly table is still being built
 * the block is `unavailable` for a known reason: the panel is then an empty panel that says so, not a failure
 * with a Retry, and the live panels around it stay complete.
 */
export function useHistoryPanel<A, T>(read: ReadState<A>, pick: (answer: A) => Block<T>, options: Omit<BlockPanelOptions<T>, "expected"> = {}): BlockPanelProps & { emptyLabel?: string } {
  const state = useBlockPanel(read, pick, { expected: HISTORY, ...options });
  const block = read.data ? pick(read.data) : null;
  return block && block.status === "unavailable" && historyIsWarming(block.reasons) ? { ...state, status: "empty", emptyLabel: "Building the history" } : state;
}
