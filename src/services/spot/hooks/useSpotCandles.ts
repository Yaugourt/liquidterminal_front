import { useCallback, useEffect, useRef, useState } from "react";
import { usePastLoadingLimit } from "@/hooks/loadingLimit";
import { useDataFetching } from "@/hooks/useDataFetching";
import { setVisibleInterval } from "@/lib/visibility";
import { fetchSpotCandles } from "../api";
import { SPOT_TOKEN_CODE, type SpotCandleInterval, type SpotCandlesRead, type SpotTokenCandles } from "../token-types";
import { keepSame } from "./keep-same";

/** The candles on screen are read again this often: hours every 2 minutes, days every 10 (docs/DATA_BUDGET.md FR-235). */
export const SPOT_CANDLES_POLL_MS: Readonly<Record<SpotCandleInterval, number>> = { "1h": 120_000, "1d": 600_000 };
/** While the backend says it has not read them yet, they are asked again this soon, at most this many times. */
export const SPOT_CANDLES_FIRST_MS = 5_000;
export const SPOT_CANDLES_FIRST_TRIES = 5;
/** Past those tries, as long as it has none to give: it reads them as soon as it has room, and the panel has nothing to show. */
export const SPOT_CANDLES_WAIT_MS = 15_000;

/** An answer is of the pair and interval asked: while another one's is still held, this one has not come back. */
const isOf = (read: SpotCandlesRead | null, pair: string | null, interval: SpotCandleInterval) =>
  read !== null && (!read.known || (read.answer.pair.coin === pair && read.answer.interval === interval));

/**
 * The candles of the pair shown: read once, then every 2 minutes (hours) or 10 (days) while their panel is on screen and
 * the browser tab visible. The first ask of a pair starts the backend's own read: as long as the answer says so, it is
 * asked again after 5 s, five times at most, then every 15 s. A failed read keeps the candles held for this pair and interval.
 * @param index The token's index.
 * @param pair The coin of the pair shown; null asks nothing.
 * @param onScreen Whether the panel is in the window.
 * @param enabled False asks nothing, not even the first read; what was read stays.
 */
export function useSpotCandles(index: number, pair: string | null, interval: SpotCandleInterval, onScreen: boolean, enabled = true) {
  const held = useRef<SpotCandlesRead | null>(null);
  const fetchFn = useCallback(
    async (signal?: AbortSignal): Promise<SpotCandlesRead> => {
      if (pair === null) return { known: false };
      const next = await fetchSpotCandles(index, pair, interval, signal);
      held.current = keepSame(held.current, next);
      return held.current;
    },
    [index, pair, interval]
  );
  const read = useDataFetching<SpotCandlesRead>({
    fetchFn,
    // The timer below is its own: it has to stop with the panel out of sight without dropping what is held.
    refreshInterval: 0,
    dependencies: [index, pair, interval],
    maxRetries: 0,
    enabled,
  });
  const { data, isLoading, refetch } = read;

  const current = isOf(data, pair, interval) ? data : null;
  const answer: SpotTokenCandles | null = current?.known ? current.answer : null;
  const notRead = answer?.candles.reasons.includes(SPOT_TOKEN_CODE.candlesNotRead) ?? false;
  const isLate = usePastLoadingLimit(notRead, refetch);
  const key = `${pair}:${interval}`;
  /** The short asks made for this pair and interval, and when it was last asked. */
  const asked = useRef({ key, tries: 0, at: 0 });
  /** Bumped when an ask of the timer ends, failed or not, so the next one is timed from there. */
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    if (asked.current.key !== key || asked.current.at === 0) asked.current = { key, tries: 0, at: Date.now() };
    if (pair === null || !onScreen || isLoading) return;
    if (answer !== null && !notRead) asked.current.tries = 0;
    const soon = notRead && asked.current.tries < SPOT_CANDLES_FIRST_TRIES;
    const ask = () => {
      asked.current.at = Date.now();
      if (soon) asked.current.tries += 1;
      void refetch().finally(() => setBeat((n) => n + 1));
    };
    if (soon) {
      const timer = setTimeout(ask, SPOT_CANDLES_FIRST_MS);
      return () => clearTimeout(timer);
    }
    const period = notRead ? SPOT_CANDLES_WAIT_MS : SPOT_CANDLES_POLL_MS[interval];
    // Back on screen after more than a period: ask at once.
    if (Date.now() - asked.current.at >= period) ask();
    return setVisibleInterval(ask, period);
  }, [enabled, onScreen, isLoading, answer, notRead, key, pair, interval, beat, refetch]);

  return {
    answer,
    /** The backend still reads them and there are tries left, or the first answer is not back. */
    isLoading: pair !== null && current === null && read.error === null,
    /** True while the backend has not read them and the short asks go on, up to the limit of the page (the asks go on after it). */
    notRead: notRead && !isLate && (asked.current.key !== key || asked.current.tries < SPOT_CANDLES_FIRST_TRIES),
    /** The token no longer has this pair. */
    gone: current !== null && !current.known,
    error: current === null ? read.error : null,
    isStale: read.isStale,
    refetch,
  };
}
