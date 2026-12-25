"use client";

import { useMemo } from "react";
import { LIQUIDATIONS_NOT_READY, usePerpsLiquidations, type PerpsLiquidations } from "@/services/perps";
import type { ReadState } from "../shared/read";
import type { LiquidationsParams } from "./useLiquidationsParams";

/** What a read of the Liquidations route is, for the panels. */
export interface LiquidationsRead extends ReadState<PerpsLiquidations> {
  period: LiquidationsParams["period"];
  scope: LiquidationsParams["scope"];
  /** The backend has no copy of this period yet (503): the panels wait instead of failing. */
  notReady: boolean;
}

/**
 * The one read of the page for the asked period and scope. While another period loads the hook still holds the
 * previous answer: it is not this period's, so the panels see no answer (loading) rather than figures of
 * another window under this window's label.
 */
export function useLiquidationsRead({ period, scope }: LiquidationsParams): LiquidationsRead {
  const { data, isLoading, error, isStale, refetch } = usePerpsLiquidations(period, scope);
  return useMemo(() => {
    const own = data !== null && data.period === period && data.scope === scope ? data : null;
    return {
      period,
      scope,
      data: own,
      isLoading: isLoading || (data !== null && own === null),
      hasError: error !== null && own === null,
      isStale: isStale && own !== null,
      refetch,
      notReady: own === null && error?.message === LIQUIDATIONS_NOT_READY,
    };
  }, [data, isLoading, error, isStale, refetch, period, scope]);
}
