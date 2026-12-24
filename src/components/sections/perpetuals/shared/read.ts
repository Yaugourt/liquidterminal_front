"use client";

import { useMemo } from "react";
import type { PanelState } from "@/components/socle/panel-state";

/** What a read of a route is, for the panels: the answer, whether it is old, and whether it failed. */
export interface ReadState<T> {
  data: T | null;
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

/** The pieces of a `useDataFetching` result the panels read, in one stable object (it changes only when one of them does). */
export function useReadState<T>(hook: { data: T | null; isLoading: boolean; error: Error | null; isStale: boolean; refetch: () => void }): ReadState<T> {
  const { data, isLoading, error, isStale, refetch } = hook;
  return useMemo(() => ({ data, isLoading, hasError: error !== null, isStale, refetch }), [data, isLoading, error, isStale, refetch]);
}

/**
 * The read of a request that can change while the panel stays mounted (a window, a perimeter): the hook keeps the
 * previous answer on screen while the new one loads, and only an answer `isFor` says belongs to the current
 * request counts, so a switch shows the loading state instead of the old figures under a new label.
 */
export function useMatchedReadState<T>(hook: Parameters<typeof useReadState<T>>[0], isFor: (answer: T) => boolean): ReadState<T> {
  const matched = hook.data && isFor(hook.data) ? hook.data : null;
  return useReadState({ ...hook, data: matched });
}
