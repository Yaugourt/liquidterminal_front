"use client";

import { useMemo } from "react";
import { blockToPanelState, type PanelState } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import type { Block } from "@/services/perps";
import type { BlockPanelProps, ReadState } from "./read";

/**
 * A block with its routine `partial` read as `ok`: `routine` lists the reasons that describe the normal state of a
 * page (a source that cuts its rows, a live feed that is off), not a fault. Any other reason keeps the block partial.
 */
export function settleBlock<T>(block: Block<T>, routine: ReadonlySet<string>): Block<T> {
  return block.status === "partial" && block.reasons.every((reason) => routine.has(reason)) ? { ...block, status: "ok" } : block;
}

const SEVERITY: Record<PanelState["status"], number> = { ready: 0, partial: 1, stale: 2, empty: 0, loading: 0, error: 0 };

/**
 * The panel props of a panel made of several blocks of one answer: it is `partial` while one of them has no figure,
 * `error` only when none was read, and its foot dates it by its OLDEST block (one read time per panel) and names every
 * source. `routine` reasons never make a block partial (see `settleBlock`).
 */
export function useBlocksPanel<A>(read: ReadState<A>, pick: (answer: A) => ReadonlyArray<Block<unknown>>, expected: readonly SourceId[], routine: ReadonlySet<string> = new Set()): BlockPanelProps {
  const { data, isLoading, hasError, isStale, refetch } = read;
  return useMemo(() => {
    const none = (status: "loading" | "error"): BlockPanelProps => ({ status, readAt: null, source: expected, reasons: [], onRetry: refetch });
    if (!data) return hasError && !isLoading ? none("error") : none("loading");
    const states = pick(data).map((block) => blockToPanelState(settleBlock(block, routine)));
    const readStates = states.filter((state) => state.status !== "error");
    if (readStates.length === 0) return none("error");
    let status: PanelState["status"] = readStates.reduce<PanelState["status"]>((worst, state) => (SEVERITY[state.status] > SEVERITY[worst] ? state.status : worst), "ready");
    if (status === "ready" && readStates.length < states.length) status = "partial";
    if (status === "ready" && isStale) status = "stale";
    const times = readStates.flatMap((state) => (state.readAt === null ? [] : [state.readAt]));
    const source = [...new Set(readStates.flatMap((state) => state.source))];
    return { status, readAt: times.length > 0 ? Math.min(...times) : null, source: source.length > 0 ? source : expected, reasons: readStates.flatMap((state) => state.reasons), onRetry: refetch };
    // `pick`, `expected` and `routine` are module-level constants of the panels (stable).
  }, [data, isLoading, hasError, isStale, refetch, pick, expected, routine]);
}
