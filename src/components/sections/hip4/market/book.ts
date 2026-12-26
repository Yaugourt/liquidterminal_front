"use client";

import { useCallback, useEffect, useState } from "react";
import { useL4BookStore, useL4OrderBook, type L4BookLevel, type L4BookTotals } from "@/services/market/orderbook";

/** A book that has not come back after this long is said so, with a Retry. */
export const BOOK_SILENT_MS = 10_000;

/**
 * What the book of a coin can be on this page: `loading` until its first ladder, `silent` when none came in 10 s, `live`,
 * `reconnecting` (the last ladder stays), `empty` (no order rests), `unavailable` (the backend serves no book for it),
 * `error` (the feed is not reached), `off` (nothing is asked for).
 */
export type MarketBookState = "loading" | "silent" | "live" | "reconnecting" | "empty" | "unavailable" | "error" | "off";

export interface MarketBook {
  state: MarketBookState;
  /** Best first: bids descending, asks ascending. Empty unless `live`, `reconnecting`. */
  bids: L4BookLevel[];
  asks: L4BookLevel[];
  totals: L4BookTotals | null;
  /** When the ladder on screen was made. */
  at: number | null;
  retry: () => void;
}

const NONE: L4BookLevel[] = [];

/**
 * The live order book of one coin from our own `/ws` (`l4book`). One book at a time: asking for another coin drops this
 * one, and leaving drops it.
 * @param coin `#<10 × outcome + side>`.
 * @param enabled False holds off: a settled outcome has no book.
 */
export function useMarketBook(coin: string, enabled: boolean): MarketBook {
  const book = useL4OrderBook(coin, enabled);
  const held = useL4BookStore((store) => store.coin);
  const connect = useL4BookStore((store) => store.connect);
  const disconnect = useL4BookStore((store) => store.disconnect);
  const [silent, setSilent] = useState<string | null>(null);
  // The store may still hold the coin asked for before.
  const mine = held === coin;
  const hasLadder = mine && (book.bids.length > 0 || book.asks.length > 0);
  const waiting = enabled && (!mine || book.status === "idle" || book.status === "connecting") && !hasLadder;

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

  let state: MarketBookState;
  if (!enabled) state = "off";
  else if (mine && book.status === "unavailable") state = "unavailable";
  else if (mine && book.status === "error") state = "error";
  else if (waiting) state = silent === coin ? "silent" : "loading";
  else if (book.status === "live") state = hasLadder ? "live" : "empty";
  else state = "reconnecting";

  const drawn = state === "live" || state === "reconnecting";
  return {
    state,
    bids: drawn ? book.bids : NONE,
    asks: drawn ? book.asks : NONE,
    totals: drawn || state === "empty" ? book.totals : null,
    at: drawn || state === "empty" ? book.lastUpdate : null,
    retry,
  };
}
