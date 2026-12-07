"use client";

import { useMemo } from "react";
import { blockToPanelState, type PanelState } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import type { Block, PerpsOverview } from "@/services/perps";

/** What a read of the overview is, for the panels: the answer, whether it is old, and whether it failed. */
export interface OverviewRead {
  data: PerpsOverview | null;
  isLoading: boolean;
  /** A read failed (with or without an older answer on screen). */
  hasError: boolean;
  /** An answer is on screen but the last refresh failed. */
  isStale: boolean;
  refetch: () => void;
}

/** What a `Panel` takes from its block: the state, the foot's sources and read time, and the retry. */
export interface BlockPanelProps extends PanelState {
  onRetry: () => void;
}

interface Options<T> {
  /** The foot names these while nothing is read yet, so a loading panel already says where its figures come from. */
  expected: readonly SourceId[];
  /** A block with data that has nothing to show (no market, no row). */
  isEmpty?: (data: T) => boolean;
  /** A block with data that is read in part only (a drawing that could not be built). */
  isPartial?: (data: T) => boolean;
}

/**
 * The panel props of one block of the overview: `blockToPanelState` plus the cases the page knows:
 * - no answer yet: `loading`, and `error` once the first read failed (with a retry, never a blank);
 * - an answer on screen whose refresh failed: `stale`, the previous figures dated by their own read time;
 * - a block whose own reading is `ok` but that could only be built in part: `partial`.
 */
export function useBlockPanel<T>(read: OverviewRead, pick: (overview: PerpsOverview) => Block<T>, options: Options<T>): BlockPanelProps {
  const { data, isLoading, hasError, isStale, refetch } = read;
  const { expected, isEmpty, isPartial } = options;
  return useMemo(() => {
    const block = data ? pick(data) : null;
    let state: PanelState;
    if (!block) {
      state = hasError && !isLoading ? { status: "error", readAt: null, source: expected, reasons: [] } : { status: "loading", readAt: null, source: expected, reasons: [] };
    } else {
      state = blockToPanelState(block, { isEmpty });
      if (state.status === "ready" && block.data && isPartial?.(block.data)) state = { ...state, status: "partial" };
      if (state.status === "ready" && isStale) state = { ...state, status: "stale" };
    }
    if (state.source.length === 0) state = { ...state, source: expected };
    return { ...state, onRetry: refetch };
    // `pick`, `isEmpty` and `isPartial` are module-level functions of the panels: they never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, isLoading, hasError, isStale, refetch, expected]);
}

/** The oldest read time of the answer's blocks: a page is as old as its oldest figure. Null before any answer. */
export function oldestReadAt(overview: PerpsOverview | null): number | null {
  if (!overview) return null;
  const blocks: Block<unknown>[] = [overview.ribbon, overview.moves, overview.funding, overview.largest, overview.categories, overview.dexes, overview.orderCost, overview.liquidations, overview.twapFlow, overview.revenue];
  const reads = blocks.map((block) => block.readAt).filter((readAt): readAt is number => readAt !== null);
  return reads.length > 0 ? Math.min(...reads) : null;
}
