import { useEffect } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { isDocumentHidden } from "@/lib/visibility";
import { fetchFlows, fetchOverview, fetchQueueHistory, fetchSet, fetchStakers, fetchValidator, isSwitchedOff, notReadySeconds } from "../api";

/** The pages built on the register, which the back reads every minute. */
export const VALIDATORS_POLL_MS = 60_000;
/** The stakers and the flows: the 100 addresses are read one by one, over minutes. */
export const VALIDATORS_SLOW_POLL_MS = 300_000;
/** The queue by day: our record gains a row a day. */
export const VALIDATORS_HISTORY_POLL_MS = 3_600_000;

// `maxRetries: 0`: a failed page shows its Retry at once; the poll asks again by itself.
const POLL = { refreshInterval: VALIDATORS_POLL_MS, maxRetries: 0 } as const;
const SLOW_POLL = { refreshInterval: VALIDATORS_SLOW_POLL_MS, maxRetries: 0 } as const;

/** Adds the "not ready yet" answer of the service (503 with a delay: asked again after it, once per answer) and the "off" one. A hidden tab leaves it to the poll. */
function useServiceState<H extends { error: Error | null; refetch: () => void }>(hook: H): H & { notReady: boolean; isOff: boolean } {
  const { error, refetch } = hook;
  const seconds = notReadySeconds(error);
  useEffect(() => {
    if (seconds === null) return;
    const timer = setTimeout(() => {
      if (!isDocumentHidden()) refetch();
    }, seconds * 1000);
    return () => clearTimeout(timer);
  }, [seconds, error, refetch]);
  return { ...hook, notReady: seconds !== null, isOff: isSwitchedOff(error) };
}

/** One read per page (docs/DATA_BUDGET.md FR-250 to FR-254), paused while the browser tab is hidden. A failed refresh keeps the last answer. */
export const useValidatorsOverview = () => useServiceState(useDataFetching({ fetchFn: fetchOverview, dependencies: [], ...POLL }));
export const useValidatorSet = () => useServiceState(useDataFetching({ fetchFn: fetchSet, dependencies: [], ...POLL }));
export const useStakers = () => useServiceState(useDataFetching({ fetchFn: fetchStakers, dependencies: [], ...SLOW_POLL }));
export const useStakingFlows = () => useServiceState(useDataFetching({ fetchFn: fetchFlows, dependencies: [], ...SLOW_POLL }));
/** The unstaking queue by day, for the panel that draws it: that panel's own read (FR-307). */
export const useQueueHistory = () => useServiceState(useDataFetching({ fetchFn: fetchQueueHistory, dependencies: [], refreshInterval: VALIDATORS_HISTORY_POLL_MS, maxRetries: 0 }));

/** One validator. The answer carries the address it was asked for: the previous one never shows under a new address. */
export function useOneValidator(address: string) {
  const hook = useServiceState(useDataFetching({ fetchFn: async (signal) => ({ address, read: await fetchValidator(address, signal) }), dependencies: [address], ...POLL }));
  return { ...hook, data: hook.data?.address === address ? hook.data.read : null };
}
