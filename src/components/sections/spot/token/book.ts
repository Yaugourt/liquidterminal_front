"use client";

import { useCallback, useEffect, useState } from "react";
import { useL4BookStore, useL4OrderBook, type L4BookLevel } from "@/services/market/orderbook";

/** A book that has not come back after this long is said so, with a Retry. */
export const BOOK_SILENT_MS = 10_000;

/**
 * What the live book of a pair can be: `loading` until its first ladder, `silent` when none came in 10 s, `live`,
 * `reconnecting` (the last ladder stays), `empty` (no order rests), `unavailable` (no book is served for it), `error`
 * (the feed is not reached).
 */
export type LiveBookState = "loading" | "silent" | "live" | "reconnecting" | "empty" | "unavailable" | "error";

export interface LiveBook {
  state: LiveBookState;
  /** Best first: bids descending, asks ascending. Empty unless `live` or `reconnecting`. */
  bids: L4BookLevel[];
  asks: L4BookLevel[];
  /** When the ladder on screen was made. */
  at: number | null;
  retry: () => void;
}

const NONE: L4BookLevel[] = [];

/**
 * The live order book of one pair from our own `/ws` (`l4book`), opened while the panel that reads it is mounted and
 * dropped with it, or for another pair. To move into the kit: the HIP-4 market page has the same hook.
 * @param coin The coin of the pair, `@107` or `PURR/USDC`.
 */
export function useLiveBook(coin: string): LiveBook {
  const book = useL4OrderBook(coin, true);
  const held = useL4BookStore((store) => store.coin);
  const connect = useL4BookStore((store) => store.connect);
  const disconnect = useL4BookStore((store) => store.disconnect);
  const [silent, setSilent] = useState<string | null>(null);
  // The store may still hold the coin asked for before.
  const mine = held === coin;
  const hasLadder = mine && (book.bids.length > 0 || book.asks.length > 0);
  const waiting = (!mine || book.status === "idle" || book.status === "connecting") && !hasLadder;

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSilent(coin), BOOK_SILENT_MS);
    return () => {
      clearTimeout(timer);
      setSilent(null);
    };
  }, [waiting, coin]);

  const retry = useCallback(() => {
    setSilent(null);
    disconnect();
    connect(coin);
  }, [coin, connect, disconnect]);

  let state: LiveBookState;
  if (mine && book.status === "unavailable") state = "unavailable";
  else if (mine && book.status === "error") state = "error";
  else if (waiting) state = silent === coin ? "silent" : "loading";
  else if (book.status === "live") state = hasLadder ? "live" : "empty";
  else state = "reconnecting";

  const drawn = state === "live" || state === "reconnecting";
  return { state, bids: drawn ? book.bids : NONE, asks: drawn ? book.asks : NONE, at: drawn || state === "empty" ? book.lastUpdate : null, retry };
}
