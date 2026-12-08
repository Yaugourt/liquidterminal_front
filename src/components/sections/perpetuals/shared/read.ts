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
