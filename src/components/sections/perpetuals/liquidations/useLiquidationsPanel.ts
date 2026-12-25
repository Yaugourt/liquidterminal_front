"use client";

import type { Block, PerpsLiquidations } from "@/services/perps";
import type { SourceId } from "@/components/socle/sources";
import { withFeedState } from "../shared/liquidation-feed";
import type { BlockPanelProps } from "../shared/read";
import { useBlockPanel, type BlockPanelOptions } from "../shared/useBlockPanel";
import type { LiquidationsRead } from "./useLiquidationsRead";

/** The foot names our own table while nothing is read yet. */
const EXPECTED: readonly SourceId[] = ["liquidterminal"];

/** What every panel says while the backend prepares the period's first copy. */
const PREPARING = "Preparing this period";

/**
 * The panel props of one block of the Liquidations answer: `useBlockPanel`, plus the wait for a period the
 * backend has no copy of yet (an empty panel that says so, not a failure with a Retry) and a recording that
 * cannot speak for the window (`withFeedState`).
 */
export function useLiquidationsPanel<T>(read: LiquidationsRead, pick: (answer: PerpsLiquidations) => Block<T>, options: Omit<BlockPanelOptions<T>, "expected"> = {}): BlockPanelProps & { emptyLabel?: string } {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, ...options });
  if (read.notReady) return { ...state, status: "empty", emptyLabel: PREPARING };
  return withFeedState(state, read.data?.totals.data?.events === 0, read.data?.quality.data?.lastEventAt);
}
