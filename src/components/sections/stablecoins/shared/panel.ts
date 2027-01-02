"use client";

import type { PanelStatus } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import type { StableBlock } from "@/services/stable";
import type { ReadState } from "../../perpetuals/shared/read";

export interface StablePanelProps {
  status: PanelStatus;
  readAt: number | null;
  source: SourceId | readonly SourceId[];
  onRetry: () => void;
}

/** What a panel of the section takes: its block, and the state of the page's read. */
export interface PanelOf<T> {
  block: StableBlock<T> | null;
  state: StablePanelProps;
}

/**
 * The props a block gives its panel. `readAt` is the read of the oldest input, so the foot never looks fresher than the
 * figures. `source`: the spot balances, the holders and what comes from a stored series are Liquid Terminal's. A refresh that failed makes every fresh panel stale: its figures are the previous answer's.
 */
export function panelOf<A, T>(read: ReadState<A>, block: StableBlock<T> | null | undefined, source: StablePanelProps["source"] = "hyperliquid"): PanelOf<T> {
  const { isLoading, hasError, isStale, refetch } = read;
  if (!block) return { block: null, state: { status: hasError && !isLoading ? "error" : "loading", readAt: null, source, onRetry: refetch } };
  const status: PanelStatus = block.status === "unavailable" ? "error" : block.status === "stale" || isStale ? "stale" : block.status === "partial" ? "partial" : "ready";
  return { block, state: { status, readAt: block.readAt, source, onRetry: refetch } };
}

/** The daily series and the lists of holders the API keeps. */
export const SERIES_SOURCE: SourceId = "liquidterminal";
export const MIXED_SOURCE: readonly SourceId[] = ["hyperliquid", "liquidterminal"];
