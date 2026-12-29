"use client";

import type { PanelStatus } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import type { ValidatorsBlock } from "@/services/validators";
import type { ReadState } from "../../perpetuals/shared/read";

export interface ValidatorsPanelProps {
  status: PanelStatus;
  readAt: number | null;
  source: SourceId | readonly SourceId[];
  onRetry: () => void;
}

/** What a panel of the section takes: its block, and the state of the page's read. */
export interface PanelOf<T> {
  block: ValidatorsBlock<T> | null;
  state: ValidatorsPanelProps;
}

/**
 * The props a block gives its panel. `readAt` is the read of the oldest input, so the foot never looks fresher than the
 * figures. `source`: what comes from the stored days of the register is Liquid Terminal's. A refresh that failed makes every fresh panel stale: its figures are the previous answer's.
 */
export function panelOf<A, T>(read: ReadState<A>, block: ValidatorsBlock<T> | null | undefined, source: ValidatorsPanelProps["source"] = "hyperliquid"): PanelOf<T> {
  const { isLoading, hasError, isStale, refetch } = read;
  if (!block) return { block: null, state: { status: hasError && !isLoading ? "error" : "loading", readAt: null, source, onRetry: refetch } };
  const status: PanelStatus = block.status === "unavailable" ? "error" : block.status === "stale" || isStale ? "stale" : block.status === "partial" ? "partial" : "ready";
  return { block, state: { status, readAt: block.readAt, source, onRetry: refetch } };
}

/** The register of now against a day Liquid Terminal keeps. */
export const MIXED_SOURCE: readonly SourceId[] = ["hyperliquid", "liquidterminal"];
export const DAYS_SOURCE: SourceId = "liquidterminal";
/** The stored days, and the data source when some of them come from its history. */
export const daysSource = (past: number | undefined): ValidatorsPanelProps["source"] => (past ? ["liquidterminal", "hypedexer"] : DAYS_SOURCE);
