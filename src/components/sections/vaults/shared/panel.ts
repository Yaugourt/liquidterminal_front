"use client";

import type { PanelStatus } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import type { VaultsBlock } from "@/services/vaults";
import type { ReadState } from "../../perpetuals/shared/read";

export interface VaultPanelProps {
  status: PanelStatus;
  readAt: number | null;
  source: SourceId;
  onRetry: () => void;
}

/** What a panel of the section takes: its block, and the state of the page's read. */
export interface PanelOf<T> {
  block: VaultsBlock<T> | null;
  state: VaultPanelProps;
}

/**
 * The props a block gives its panel. `readAt` is the read of the oldest input, so the foot never looks fresher than the
 * figures. A refresh that failed makes every fresh panel stale: its figures are the previous answer's.
 */
export function panelOf<A, T>(read: ReadState<A>, block: VaultsBlock<T> | null | undefined): PanelOf<T> {
  const { isLoading, hasError, isStale, refetch } = read;
  if (!block) return { block: null, state: { status: hasError && !isLoading ? "error" : "loading", readAt: null, source: "hyperliquid", onRetry: refetch } };
  const status: PanelStatus = block.status === "unavailable" ? "error" : block.status === "stale" || isStale ? "stale" : block.status === "partial" ? "partial" : "ready";
  return { block, state: { status, readAt: block.readAt, source: "hyperliquid", onRetry: refetch } };
}
