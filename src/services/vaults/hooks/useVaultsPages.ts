import { useEffect, useMemo, useState } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { isDocumentHidden } from "@/lib/visibility";
import { fetchUserVaults, fetchVault, fetchVaultsHlp, fetchVaultsOverview, notReadySeconds, userVaultsSearch } from "../api";
import type { UserVaultsQuery, VaultRead } from "../types";

/** The pages poll every minute: the back reads HLP and the lists at that pace at most. */
export const VAULTS_POLL_MS = 60_000;
/** A vault whose first read waits for its turn is asked again after this. */
export const VAULT_QUEUED_MS = 10_000;
export const READ_QUEUED = "VAULTS_READ_QUEUED";

// `maxRetries: 0`: a failed page shows its Retry at once; the poll asks again by itself.
const POLL = { refreshInterval: VAULTS_POLL_MS, maxRetries: 0 } as const;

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

/** Adds the "not ready yet" answer of the service (503 with a delay): the read is asked again after that delay. */
function useNotReady<H extends { error: Error | null; refetch: () => void }>(hook: H): H & { notReady: boolean } {
  const seconds = notReadySeconds(hook.error);
  useAskAgain(seconds === null ? null : seconds * 1000, hook.error, hook.refetch);
  return { ...hook, notReady: seconds !== null };
}

/**
 * A request that changes while the page is open (a filter, every position) and fails leaves the page with the last answer it
 * had, marked as old, instead of nothing: only what the request changes is missing.
 */
function useLastAnswer<T, H extends { data: T | null; error: Error | null; isStale: boolean }>(hook: H): H {
  const [last, setLast] = useState<T | null>(null);
  if (hook.data !== null && hook.data !== last) setLast(hook.data);
  return hook.data === null && last !== null ? { ...hook, data: last, isStale: hook.isStale || hook.error !== null } : hook;
}

/** One read per page (docs/DATA_BUDGET.md FR-218 to FR-221), paused while the browser tab is hidden. A failed refresh keeps the last answer. */
export const useVaultsOverview = () => useNotReady(useDataFetching({ fetchFn: fetchVaultsOverview, dependencies: [], ...POLL }));

export const useVaultsHlp = (allPositions: boolean) => useLastAnswer(useNotReady(useDataFetching({ fetchFn: (signal) => fetchVaultsHlp(allPositions, signal), dependencies: [allPositions], ...POLL })));

/** The answer carries the request it belongs to: the table of the previous filter never shows under the new one. */
export function useUserVaults(query: UserVaultsQuery) {
  const key = userVaultsSearch(query);
  const hook = useLastAnswer(useNotReady(useDataFetching({ fetchFn: async (signal) => ({ key, answer: await fetchUserVaults(query, signal) }), dependencies: [key], ...POLL })));
  return { ...hook, data: hook.data?.answer ?? null, isCurrent: hook.data?.key === key, hasFailed: hook.error !== null };
}

/** The vaults read one by one move with the rounds of the service, minutes apart. */
export const READ_VAULTS_POLL_MS = 300_000;
/** A second, fixed request of the User vaults page (docs/DATA_BUDGET.md FR-296), asked only while a drawing that needs it is on screen. */
export const useReadVaults = (query: UserVaultsQuery, enabled: boolean) => useDataFetching({ fetchFn: (signal) => fetchUserVaults(query, signal), dependencies: [], refreshInterval: READ_VAULTS_POLL_MS, maxRetries: 0, enabled });

const isQueued = (read: VaultRead | null): boolean =>
  read?.kind === "user" && Object.entries(read.vault).some(([name, block]) => name !== "page" && (block as { reasons: string[] }).reasons.includes(READ_QUEUED));

/** One vault (an empty address asks for nothing); while its first read is queued it is asked again every ten seconds. */
export function useVault(address: string) {
  const hook = useNotReady(useDataFetching({ fetchFn: async (signal) => ({ address, read: address === "" ? ({ kind: "invalid" } as const) : await fetchVault(address, signal) }), dependencies: [address], ...POLL }));
  // The answer of the previous address does not count while the new one loads.
  const read = hook.data?.address === address ? hook.data.read : null;
  const queued = useMemo(() => isQueued(read), [read]);
  useAskAgain(queued ? VAULT_QUEUED_MS : null, read, hook.refetch);
  return { ...hook, data: read, queued };
}
