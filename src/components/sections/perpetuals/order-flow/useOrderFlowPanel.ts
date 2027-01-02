"use client";

import { useMemo } from "react";
import { blockToPanelState, type PanelState } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import type { Block, PerpsOrderFlow } from "@/services/perps";
import type { BlockPanelProps, ReadState } from "../shared/read";
import { useBlockPanel, type BlockPanelOptions } from "../shared/useBlockPanel";

/** What a read of the Order flow route is, for the panels. */
export type OrderFlowRead = ReadState<PerpsOrderFlow>;

/** The orders, the trades and the closed-trades summary come from the provider; the large trades and the running orders also from Hyperliquid's mid prices. */
const EXPECTED: readonly SourceId[] = ["hypedexer"];

/** The panel props of one block of the Order flow answer (its own status, read time and retry). */
export function useOrderFlowPanel<T>(read: OrderFlowRead, pick: (answer: PerpsOrderFlow) => Block<T>, options: Omit<BlockPanelOptions<T>, "expected"> = {}): BlockPanelProps & { emptyLabel?: string } {
  return useBlockPanel(read, pick, { expected: EXPECTED, ...options });
}

const SEVERITY: Record<PanelState["status"], number> = { ready: 0, partial: 1, stale: 2, empty: 0, loading: 0, error: 0 };

/**
 * The panel props of a panel that is made of several blocks (the ribbon): it takes the figures of the blocks it has
 * and is `partial` while one of them has none; it is `error` only when none of them was read. Its foot dates it by
 * its oldest block.
 */
export function useBlocksPanel(read: OrderFlowRead, pick: (answer: PerpsOrderFlow) => ReadonlyArray<Block<unknown>>): BlockPanelProps {
  const { data, isLoading, hasError, isStale, refetch } = read;
  return useMemo(() => {
    const none = (status: "loading" | "error"): BlockPanelProps => ({ status, readAt: null, source: EXPECTED, reasons: [], onRetry: refetch });
    if (!data) return hasError && !isLoading ? none("error") : none("loading");
    const states = pick(data).map((block) => blockToPanelState(block));
    const read = states.filter((state) => state.status !== "error");
    if (read.length === 0) return none("error");
    let status: PanelState["status"] = read.reduce<PanelState["status"]>((worst, state) => (SEVERITY[state.status] > SEVERITY[worst] ? state.status : worst), "ready");
    // A block with no figure leaves the panel partial, never ready with a cell silently missing.
    if (status === "ready" && read.length < states.length) status = "partial";
    if (status === "ready" && isStale) status = "stale";
    const times = read.flatMap((state) => (state.readAt === null ? [] : [state.readAt]));
    const source = [...new Set(read.flatMap((state) => state.source))];
    return { status, readAt: times.length > 0 ? Math.min(...times) : null, source: source.length > 0 ? source : EXPECTED, reasons: read.flatMap((state) => state.reasons), onRetry: refetch };
    // `pick` is a module-level function of the panel (stable).
  }, [data, isLoading, hasError, isStale, refetch, pick]);
}
