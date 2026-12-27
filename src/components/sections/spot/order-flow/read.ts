"use client";

import { useMemo } from "react";
import type { SpotOrderFlow } from "@/services/spot";
import type { ReadState } from "../../perpetuals/shared/read";
import { useEstimateInstant } from "./clock";
import { liveOrders, pairLines, servedTotals, totalsOf, volumesOf } from "./model";

/** The read of `/spot/order-flow`, and what the device's clock is wrong by (almost always 0). */
export interface SpotFlowRead extends ReadState<SpotOrderFlow> {
  clockOffsetMs: number;
}

/**
 * The running orders at the page's instant and what adds up from them. One instant for every panel that asks, so a total
 * and the rows it is made of never disagree.
 */
export function useLiveOrders(read: SpotFlowRead) {
  const data = read.data;
  const at = useEstimateInstant(data?.asOf ?? null, read.clockOffsetMs);
  const orders = data?.orders.data ?? null;
  const pairs = data?.pairs.data ?? null;
  const summary = data?.summary.data ?? null;
  const rows = useMemo(() => (orders && at !== null ? liveOrders(orders.rows, at) : null), [orders, at]);
  const lines = useMemo(() => pairLines(rows, pairs), [rows, pairs]);
  const totals = useMemo(() => (rows ? totalsOf(rows, volumesOf(pairs)) : summary ? servedTotals(summary) : null), [rows, pairs, summary]);
  return { at, rows, lines, totals };
}
