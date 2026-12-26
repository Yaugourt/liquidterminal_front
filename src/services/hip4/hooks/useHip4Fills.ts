import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip4Fills } from "../api";
import type { Hip4Fills } from "../fills-types";
import type { Hip4MarketRef } from "../market-types";

/** The latest fills are read again this often while their panel is mounted (docs/DATA_BUDGET.md FR-226). */
export const HIP4_FILLS_POLL_MS = 10_000;

/**
 * The newest HIP-4 trade lines, read every 10 s while the caller is mounted (paused while the browser tab is hidden).
 * Changing `min` or the market reads again; `data` keeps the previous answer meanwhile, whose `filters` say which one it
 * is.
 * @param min Keeps the lines of at least this amount, USDC; 0 keeps all.
 * @param market Keeps the lines of one market; null keeps every market's.
 */
export function useHip4Fills(min: number, market: Hip4MarketRef | null = null) {
  const kind = market?.kind ?? null;
  const id = market?.id ?? null;
  const fetchFn = useCallback((signal?: AbortSignal) => fetchHip4Fills(min, signal, kind !== null && id !== null ? { kind, id } : null), [min, kind, id]);
  return useDataFetching<Hip4Fills>({
    fetchFn,
    refreshInterval: HIP4_FILLS_POLL_MS,
    dependencies: [min, kind, id],
    maxRetries: 0,
  });
}
