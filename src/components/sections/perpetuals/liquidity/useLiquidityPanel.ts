"use client";

import { useMemo } from "react";
import { blockToPanelState, type PanelState } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import type { Block, PerpsLiquidity } from "@/services/perps";
import type { BlockPanelProps, ReadState } from "../shared/read";
import { useBlockPanel, type BlockPanelOptions } from "../shared/useBlockPanel";

/** What a read of the Liquidity route is, for the panels. */
export type LiquidityRead = ReadState<PerpsLiquidity>;

/** The books come from Hyperliquid; the order cost from the data provider. */
export const BOOK_SOURCES: readonly SourceId[] = ["hyperliquid"];
export const COST_SOURCES: readonly SourceId[] = ["hypedexer"];

/**
 * Reasons that describe the normal state of the page, not a fault: the markets that have no read yet are counted
 * by the page ("Read N of M markets"), and the order cost is read for a few markets only, so every cell without one
 * already says why. A history that is young or has missing hours says so in its legend and draws the holes as holes.
 * A block that is `partial` for these reasons alone is as good as `ok`.
 */
const ROUTINE_REASONS: ReadonlySet<string> = new Set(["LIQUIDITY_MARKETS_MISSING", "LIQUIDITY_REST_OFF", "LIQUIDITY_COST_EXTENDED_OFF", "LIQUIDITY_COST_NOT_TIER_A", "LIQUIDITY_COST_NOT_READ", "LIQUIDITY_HISTORY_WARMING", "LIQUIDITY_HISTORY_GAPS"]);

/** The block with its routine `partial` read as `ok`; any other reason keeps the block partial. */
export function settled<T>(block: Block<T>): Block<T> {
  return block.status === "partial" && block.reasons.every((reason) => ROUTINE_REASONS.has(reason)) ? { ...block, status: "ok" } : block;
}

/** The panel props of one block of the Liquidity answer (its own status, read time and retry). */
export function useLiquidityPanel<T>(read: LiquidityRead, pick: (answer: PerpsLiquidity) => Block<T>, options: Omit<BlockPanelOptions<T>, "expected"> & { expected?: readonly SourceId[] } = {}): BlockPanelProps {
  const { expected = BOOK_SOURCES, ...rest } = options;
  return useBlockPanel(read, (answer) => settled(pick(answer)), { expected, ...rest });
}

const SEVERITY: Record<PanelState["status"], number> = { ready: 0, partial: 1, stale: 2, empty: 0, loading: 0, error: 0 };

/**
 * The panel props of a panel made of several blocks (the ribbon): it is `partial` while one of them has no figure,
 * `error` only when none was read, and its foot dates it by its oldest block and names every source.
 */
export function useLiquidityBlocksPanel(read: LiquidityRead, pick: (answer: PerpsLiquidity) => ReadonlyArray<Block<unknown>>): BlockPanelProps {
  const { data, isLoading, hasError, isStale, refetch } = read;
  return useMemo(() => {
    const none = (status: "loading" | "error"): BlockPanelProps => ({ status, readAt: null, source: BOOK_SOURCES, reasons: [], onRetry: refetch });
    if (!data) return hasError && !isLoading ? none("error") : none("loading");
    const states = pick(data).map((block) => blockToPanelState(settled(block)));
    const readStates = states.filter((state) => state.status !== "error");
    if (readStates.length === 0) return none("error");
    let status: PanelState["status"] = readStates.reduce<PanelState["status"]>((worst, state) => (SEVERITY[state.status] > SEVERITY[worst] ? state.status : worst), "ready");
    if (status === "ready" && readStates.length < states.length) status = "partial";
    if (status === "ready" && isStale) status = "stale";
    const times = readStates.flatMap((state) => (state.readAt === null ? [] : [state.readAt]));
    const source = [...new Set(readStates.flatMap((state) => state.source))];
    return { status, readAt: times.length > 0 ? Math.min(...times) : null, source: source.length > 0 ? source : BOOK_SOURCES, reasons: readStates.flatMap((state) => state.reasons), onRetry: refetch };
    // `pick` is a module-level function of the panel (stable).
  }, [data, isLoading, hasError, isStale, refetch, pick]);
}
