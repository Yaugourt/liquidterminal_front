import { blockToPanelState, type PanelState } from "@/components/socle/panel-state";
import type { useSpotCandles } from "@/services/spot";

/** The read of one interval's candles, as the page makes it and the panels share it. */
export type SpotCandlesState = ReturnType<typeof useSpotCandles>;

const EXPECTED = ["hyperliquid"] as const;

/** The panel props of a panel drawn from the candles: the price and the two charts of its hours. */
export function candlePanelState(read: SpotCandlesState): PanelState {
  const block = read.answer?.candles ?? null;
  let state: PanelState;
  if (read.gone) state = { status: "empty", readAt: null, source: EXPECTED, reasons: [] };
  else if (!block) state = { status: read.error ? "error" : "loading", readAt: null, source: EXPECTED, reasons: [] };
  else if (block.data === null && read.notRead) state = { status: "loading", readAt: null, source: EXPECTED, reasons: block.reasons };
  else {
    state = blockToPanelState(block, { isEmpty: (data) => !data.rows.some((candle) => candle.n > 0) });
    if (state.status === "ready" && read.isStale) state = { ...state, status: "stale" };
  }
  return state.source.length === 0 ? { ...state, source: EXPECTED } : state;
}
