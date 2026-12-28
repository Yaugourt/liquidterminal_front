"use client";

import { useMemo } from "react";
import type { PanelStatus } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import type { HypeBlock, HypeSource } from "@/services/hype";
import type { ReadState } from "../../perpetuals/shared/read";

/** The names a foot may print. The kit has none for a public block explorer: our service keeps those lists, and the panel's legend says where they come from. */
const footSources = (sources: readonly HypeSource[]): SourceId[] => [...new Set(sources.map((id): SourceId => (id === "explorer" ? "liquidterminal" : id)))];

export interface HypePanelProps {
  status: PanelStatus;
  readAt: number | null;
  source: readonly SourceId[];
  onRetry: () => void;
}

/**
 * The props a block gives its panel. `readAt` is the read of the oldest input, so the foot never looks fresher than the
 * figures. A refresh that failed makes every fresh panel stale: its figures are the previous answer's.
 */
export function useHypePanel<A, T>(read: ReadState<A>, block: HypeBlock<T> | null, expected: readonly SourceId[]): HypePanelProps {
  const { data, isLoading, hasError, isStale, refetch } = read;
  return useMemo(() => {
    if (!data || !block) return { status: hasError && !isLoading ? "error" : "loading", readAt: null, source: expected, onRetry: refetch } as const;
    const status: PanelStatus = block.status === "unavailable" ? "error" : block.status === "stale" || isStale ? "stale" : block.status === "partial" ? "partial" : "ready";
    const source = footSources(block.source);
    return { status, readAt: block.readAt, source: source.length > 0 ? source : expected, onRetry: refetch };
    // `expected` is a module constant of the caller.
  }, [data, block, isLoading, hasError, isStale, refetch, expected]);
}
