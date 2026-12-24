"use client";

import { useMemo } from "react";
import type { PanelState } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import type { MarketsResponse } from "@/services/perps";
import type { BlockPanelProps, ReadState } from "../shared/read";

/** What a read of the markets route is, for the panels. */
export type MarketsRead = ReadState<MarketsResponse>;

interface Options {
  /** When the oldest input this panel draws was read: the answer's `readAt`, and the copies it needs (caps, categories). */
  readAt: (data: MarketsResponse) => number | null;
  /** The panel cannot be drawn from this answer (the copy it needs is missing): it shows its failure with a Retry. */
  unavailable?: (data: MarketsResponse) => boolean;
  /** Rows the panel draws from; with none it says it is empty. */
  isEmpty?: (data: MarketsResponse) => boolean;
}

/** The foot names these while nothing is read yet, so a loading panel already says where its figures come from. */
const EXPECTED: readonly SourceId[] = ["hyperliquid"];

/** The older, never the newer, of two read times: a panel is as old as its oldest input. */
export function oldestOf(...times: Array<number | null>): number | null {
  const known = times.filter((time): time is number => time !== null);
  return known.length > 0 ? Math.min(...known) : null;
}

/** The newest of read times, for the top bar's "updated": each panel shows its own read time. */
export function newestOf(...times: Array<number | null>): number | null {
  const known = times.filter((time): time is number => time !== null);
  return known.length > 0 ? Math.max(...known) : null;
}

/**
 * The panel props of the markets route. One answer feeds every panel, each reads its own inputs:
 * - no answer yet: `loading`, and `error` once the first read failed (with a retry, never a blank);
 * - an answer whose copy this panel needs is missing: `error`, the other panels keep their figures;
 * - the answer's own status `stale` or `partial`, or a refresh that failed with figures on screen: `stale` / `partial`;
 * - no row to draw: `empty`.
 * The source is Hyperliquid; a row built from HypeDexer's last tour (`stale` on the row) adds HypeDexer to the foot.
 */
export function useMarketsPanel(read: MarketsRead, { readAt, unavailable, isEmpty }: Options): BlockPanelProps {
  const { data, isLoading, hasError, isStale, refetch } = read;
  return useMemo(() => {
    let state: PanelState;
    if (!data) {
      state = { status: hasError && !isLoading ? "error" : "loading", readAt: null, source: EXPECTED, reasons: [] };
    } else {
      const source: readonly SourceId[] = data.rows.some((row) => row.stale) ? ["hyperliquid", "hypedexer"] : EXPECTED;
      const base = { readAt: readAt(data), source, reasons: data.reasons };
      if (unavailable?.(data)) state = { ...base, readAt: null, status: "error" };
      else if (isEmpty?.(data) ?? data.rows.length === 0) state = { ...base, status: "empty" };
      else if (isStale || data.status === "stale") state = { ...base, status: "stale" };
      else state = { ...base, status: data.status === "partial" ? "partial" : "ready" };
    }
    return { ...state, onRetry: refetch };
    // `readAt`, `unavailable` and `isEmpty` are module-level functions of the panels: they never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, isLoading, hasError, isStale, refetch]);
}
