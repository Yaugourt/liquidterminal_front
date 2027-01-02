"use client";

import { useEffect, useMemo, useRef } from "react";
import type { SourceId } from "@/components/socle/sources";
import { PERPS_POSITIONING_RANKING_RETRY_MS, RANKING_NOT_READY, type Block, type PerpsPositioning } from "@/services/perps";
import { useMatchedReadState, type BlockPanelProps, type ReadState } from "../shared/read";
import { useBlockPanel, type BlockPanelOptions } from "../shared/useBlockPanel";
import { historyIsWarming } from "./model";

/** What a read of the Positioning route is, for the panels. */
export type PositioningRead = ReadState<PerpsPositioning>;

/** The book and the coins come from the provider's wallet states and Hyperliquid's market contexts. */
const BOOK: readonly SourceId[] = ["hypedexer", "hyperliquid"];
/** The history is read from our own hourly table. */
const TABLE: readonly SourceId[] = ["liquidterminal"];

/** The panel props of one block of the Positioning answer (its own status, read time and retry). */
export function usePositioningPanel<T>(read: PositioningRead, pick: (answer: PerpsPositioning) => Block<T>, options: Omit<BlockPanelOptions<T>, "expected"> = {}): BlockPanelProps & { emptyLabel?: string } {
  return useBlockPanel(read, pick, { expected: BOOK, ...options });
}

/**
 * The panel props of the block that needs the hourly table (the history). While the table is being built the
 * block is `unavailable` for a known reason: the panel is then an empty panel that says so, not a failure with a
 * Retry, and the live panels around it stay complete.
 */
export function usePositioningHistoryPanel<T>(read: PositioningRead, pick: (answer: PerpsPositioning) => Block<T>, options: Omit<BlockPanelOptions<T>, "expected"> = {}): BlockPanelProps & { emptyLabel?: string } {
  const state = useBlockPanel(read, pick, { expected: TABLE, ...options });
  const block = read.data ? pick(read.data) : null;
  return block && block.status === "unavailable" && historyIsWarming(block.reasons) ? { ...state, status: "empty", emptyLabel: "Building the history" } : state;
}

/** A ranking read: the answer for the choice on screen, and whether the backend is still preparing it. */
export interface RankingRead<T> extends ReadState<T> {
  /** The route answered 503: the ranking is computed while someone watches, and is not ready yet. */
  notReady: boolean;
  /** The ranking was asked for again as many times as the page does and is still not ready. */
  gaveUp: boolean;
}

/** How many times a ranking that is not ready is asked for again, five seconds apart. */
export const RANKING_RETRIES = 12;

/**
 * The read of a ranking for the choice on screen. Only an answer for that choice counts while another loads. A
 * 503 is not a failure: the ranking is being computed, so the read asks again every 5 seconds, at most 12 times,
 * and says "Preparing the ranking" meanwhile. It never reaches the other panels of the page.
 */
export function useRankingRead<T>(hook: Parameters<typeof useMatchedReadState<T>>[0] & { error: Error | null }, isFor: (answer: T) => boolean, choice: string): RankingRead<T> {
  const read = useMatchedReadState(hook, isFor);
  const notReady = read.data === null && hook.error?.message === RANKING_NOT_READY;
  const attempts = useRef({ choice, count: 0 });
  if (attempts.current.choice !== choice) attempts.current = { choice, count: 0 };
  const { refetch } = hook;
  // A fresh timer for every failed answer: the error object changes with each 503.
  useEffect(() => {
    if (!notReady || attempts.current.count >= RANKING_RETRIES) return;
    const timer = setTimeout(() => {
      attempts.current.count += 1;
      refetch();
    }, PERPS_POSITIONING_RANKING_RETRY_MS);
    return () => clearTimeout(timer);
  }, [notReady, hook.error, refetch]);
  const gaveUp = notReady && attempts.current.count >= RANKING_RETRIES;
  return useMemo(() => ({ ...read, notReady: notReady && !gaveUp, gaveUp, hasError: read.hasError && !(notReady && !gaveUp) }), [read, notReady, gaveUp]);
}

/** The foot names the provider's rankings while nothing is read yet. */
export const RANKING_SOURCES: readonly SourceId[] = ["hypedexer"];
