import { useEffect, useState } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { isDocumentHidden } from "@/lib/visibility";
import { fetchFlowsHistory, fetchStablecoin, fetchStableFlows, fetchStableOverview, fetchStablePeg, fetchStableReserveYield, fetchStableSupply, isSwitchedOff, notReadySeconds } from "../api";
import type { HistoryRange, StableFlows } from "../types";

/** The pages whose supplies and books the back reads every minute. */
export const STABLE_POLL_MS = 60_000;
/** A history of whole hours gains a point an hour. */
export const STABLE_HOUR_POLL_MS = 3_600_000;
/** Flows and the reserve yield move by the hour or by the month. */
export const STABLE_SLOW_POLL_MS = 300_000;
/** The 24 hours of credits take more than one read: while they are being read the page asks again after this. */
export const FLOWS_READING_MS = 30_000;
export const FLOWS_READING = "STABLE_FLOWS_READING";

// `maxRetries: 0`: a failed page shows its Retry at once; the poll asks again by itself.
const POLL = { refreshInterval: STABLE_POLL_MS, maxRetries: 0 } as const;
const HOUR_POLL = { refreshInterval: STABLE_HOUR_POLL_MS, maxRetries: 0 } as const;
const SLOW_POLL = { refreshInterval: STABLE_SLOW_POLL_MS, maxRetries: 0 } as const;

/** Asks again after `ms`, once per answer (`since` changes with each one); a hidden tab leaves it to the poll. */
function useAskAgain(ms: number | null, since: unknown, refetch: () => void) {
  useEffect(() => {
    if (ms === null) return;
    const timer = setTimeout(() => {
      if (!isDocumentHidden()) refetch();
    }, ms);
    return () => clearTimeout(timer);
  }, [ms, since, refetch]);
}

/** Adds the "not ready yet" answer of the service (503 with a delay: asked again after it) and the "off" one. */
function useServiceState<H extends { error: Error | null; refetch: () => void }>(hook: H): H & { notReady: boolean; isOff: boolean } {
  const seconds = notReadySeconds(hook.error);
  useAskAgain(seconds === null ? null : seconds * 1000, hook.error, hook.refetch);
  return { ...hook, notReady: seconds !== null, isOff: isSwitchedOff(hook.error) };
}

/** Another range of a chart is another request: until it answers, the page keeps the last answer it had. */
function useLastAnswer<T, H extends { data: T | null; error: Error | null; isStale: boolean }>(hook: H): H {
  const [last, setLast] = useState<T | null>(null);
  if (hook.data !== null && hook.data !== last) setLast(hook.data);
  return hook.data === null && last !== null ? { ...hook, data: last, isStale: hook.isStale || hook.error !== null } : hook;
}

/** One read per page (docs/DATA_BUDGET.md FR-240 to FR-245), paused while the browser tab is hidden. A failed refresh keeps the last answer. */
export const useStableOverview = () => useServiceState(useDataFetching({ fetchFn: fetchStableOverview, dependencies: [], ...POLL }));
export const useStableSupply = () => useServiceState(useDataFetching({ fetchFn: fetchStableSupply, dependencies: [], ...POLL }));
export const useStableReserveYield = () => useServiceState(useDataFetching({ fetchFn: fetchStableReserveYield, dependencies: [], ...SLOW_POLL }));
export const useStablePeg = (range: HistoryRange) => useLastAnswer(useServiceState(useDataFetching({ fetchFn: (signal) => fetchStablePeg(range, signal), dependencies: [range], ...POLL })));
/** The 90 days of the peg, for the panel that sets them by hour of the day: that panel's own read (FR-242). */
export const useStablePegHours = () => useServiceState(useDataFetching({ fetchFn: (signal) => fetchStablePeg("90d", signal), dependencies: [], ...HOUR_POLL }));
/** The flows by day, for the panel that draws them: that panel's own read (FR-308). */
export const useFlowsHistory = () => useServiceState(useDataFetching({ fetchFn: fetchFlowsHistory, dependencies: [], ...HOUR_POLL }));

export const isReadingFlows = (data: StableFlows | null): boolean => data !== null && [data.glance, data.hours, data.largest].some((block) => block.reasons.includes(FLOWS_READING));
/** Flows; while its first 24 hours are being read it is asked again every 30 seconds. */
export function useStableFlows() {
  const hook = useServiceState(useDataFetching({ fetchFn: fetchStableFlows, dependencies: [], ...SLOW_POLL }));
  const reading = isReadingFlows(hook.data);
  useAskAgain(reading ? FLOWS_READING_MS : null, hook.data, hook.refetch);
  return { ...hook, reading };
}

/** One stablecoin. The answer carries the symbol it belongs to: the previous one never shows under the new name. */
export function useStablecoin(symbol: string, range: HistoryRange) {
  const hook = useLastAnswer(useServiceState(useDataFetching({ fetchFn: async (signal) => ({ symbol, read: await fetchStablecoin(symbol, range, signal) }), dependencies: [symbol, range], ...POLL })));
  return { ...hook, data: hook.data?.symbol === symbol ? hook.data.read : null };
}
