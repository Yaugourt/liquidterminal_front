import { useEffect, useMemo, useRef } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3DexTraders } from "../api";
import type { Hip3DexTraders } from "../dex-types";

/**
 * The ranking is read again every 5 minutes while its panel is mounted (docs/DATA_BUDGET.md FR-176): the provider's
 * figures move hourly, and the backend answers from a copy it keeps (a read costs the provider 3 credits, once per DEX
 * and per hour, only while a page of that DEX is watched).
 */
export const HIP3_DEX_TRADERS_POLL_MS = 300_000;
/** The first look at a DEX answers 503 `HIP3_TRADERS_WARMING` while the backend starts the read: ask again every 5 s, at most 12 times. */
export const HIP3_DEX_TRADERS_WARMING_RETRY_MS = 5_000;
const WARMING_RETRIES = 12;
const WARMING = "HIP3_TRADERS_WARMING";

/**
 * The ten top traders of one DEX. While the backend says the ranking is being read the hook asks again by itself;
 * `warming` is true meanwhile, and `gaveUp` once the twelve tries are spent.
 */
export function useHip3DexTraders(dex: string) {
  const read = useDataFetching<Hip3DexTraders>({
    fetchFn: (signal) => fetchHip3DexTraders(dex, signal),
    refreshInterval: HIP3_DEX_TRADERS_POLL_MS,
    dependencies: [dex],
    maxRetries: 0,
  });
  const isWarming = read.data?.traders.reasons.includes(WARMING) === true && read.data.traders.status === "unavailable";
  const attempts = useRef({ dex, count: 0 });
  if (attempts.current.dex !== dex) attempts.current = { dex, count: 0 };
  const { refetch } = read;
  useEffect(() => {
    if (!isWarming || attempts.current.count >= WARMING_RETRIES) return;
    const timer = setTimeout(() => {
      attempts.current.count += 1;
      refetch();
    }, HIP3_DEX_TRADERS_WARMING_RETRY_MS);
    return () => clearTimeout(timer);
  }, [isWarming, read.data, refetch]);
  const gaveUp = isWarming && attempts.current.count >= WARMING_RETRIES;
  return useMemo(() => ({ ...read, warming: isWarming && !gaveUp, gaveUp }), [read, isWarming, gaveUp]);
}
