import { useCallback, useEffect, useRef, useState } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { setVisibleInterval } from "@/lib/visibility";
import { fetchHip4MarketCandles } from "../api";
import { HIP4_MARKET_REASON, type Hip4CandlesRead, type Hip4MarketRef } from "../market-types";

/** The hourly trade prices are read again this often while their panel is on screen (docs/DATA_BUDGET.md FR-231). */
export const HIP4_CANDLES_POLL_MS = 120_000;
/** While the backend says it has not read them yet, they are asked again this soon, at most this many times. */
export const HIP4_CANDLES_FIRST_MS = 4_000;
export const HIP4_CANDLES_FIRST_TRIES = 5;
/** Past those tries, as long as it has none to give: it reads them as soon as it has room, and the panel has nothing to show. */
export const HIP4_CANDLES_WAIT_MS = 15_000;

/**
 * The trade prices of one outcome: read once when the panel first shows, then every 2 minutes while it is on screen (and
 * the browser tab visible). The first ask of an outcome starts the backend's own read: as long as the answer says so, it
 * is asked again after 4 s, five times at most, then every 15 s. A failed read keeps the candles held for this outcome.
 * @param market The market of the page.
 * @param outcomeId The chosen outcome.
 * @param onScreen Whether the panel is in the window.
 * @param enabled False while no panel wants the candles: nothing is asked.
 */
export function useHip4MarketCandles(market: Hip4MarketRef, outcomeId: number, onScreen: boolean, enabled = true) {
  const { kind, id } = market;
  const fetchFn = useCallback((signal?: AbortSignal) => fetchHip4MarketCandles({ kind, id }, outcomeId, signal), [kind, id, outcomeId]);
  const read = useDataFetching<Hip4CandlesRead>({
    fetchFn,
    // The timer below is its own: it has to stop with the panel out of sight without dropping what is held.
    refreshInterval: 0,
    dependencies: [kind, id, outcomeId],
    maxRetries: 0,
    enabled,
  });
  const { data, isLoading, refetch } = read;

  // While the answer for another outcome is still held, this one has not come back.
  const current = data !== null && (data.known === false || data.answer.outcomeId === outcomeId) ? data : null;
  const notRead = current?.known === true && current.answer.candles.reasons.includes(HIP4_MARKET_REASON.candlesNotRead);
  /** The short asks made for this outcome, and when it was last asked. */
  const asked = useRef({ outcomeId, tries: 0, at: 0 });
  /** Bumped when an ask of the timer ends, failed or not, so the next one is timed from there. */
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    if (asked.current.outcomeId !== outcomeId || asked.current.at === 0) asked.current = { outcomeId, tries: 0, at: Date.now() };
    if (!onScreen || isLoading) return;
    if (current !== null && !notRead) asked.current.tries = 0;
    const soon = notRead && asked.current.tries < HIP4_CANDLES_FIRST_TRIES;
    const ask = () => {
      asked.current.at = Date.now();
      if (soon) asked.current.tries += 1;
      void refetch().finally(() => setBeat((n) => n + 1));
    };
    if (soon) {
      const timer = setTimeout(ask, HIP4_CANDLES_FIRST_MS);
      return () => clearTimeout(timer);
    }
    const period = notRead ? HIP4_CANDLES_WAIT_MS : HIP4_CANDLES_POLL_MS;
    // Back on screen after more than a period: ask at once.
    if (Date.now() - asked.current.at >= period) ask();
    return setVisibleInterval(ask, period);
  }, [onScreen, isLoading, current, notRead, outcomeId, beat, refetch]);

  return {
    data: current,
    /** Still asking: nothing held for this outcome, or the backend is reading them and there are tries left. */
    isLoading: current === null && read.error === null,
    error: current === null ? read.error : null,
    isStale: read.isStale,
    refetch,
  };
}
