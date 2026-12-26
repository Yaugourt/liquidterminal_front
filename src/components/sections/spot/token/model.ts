import { formatShareFine } from "@/lib/formatters/numberFormatting";
import type { SpotCandle, SpotTokenPage, SpotTokenPair } from "@/services/spot";
import { isUsdc } from "../shared/labels";

/** What the panels of one token's page work out from its answer. No figure is computed twice: each panel takes it from here. */

export const HYPE_INDEX = 150;
/** The levels of a side of the live ladder, and on a phone. */
export const LADDER_LEVELS = 8;
export const LADDER_LEVELS_PHONE = 5;
export const HOLDERS_SHOWN = 10;

const DAY_MS = 86_400_000;

/** The pair the page shows: the one chosen, else the token's most traded one, else the first. Null when it is the base of none. */
export function shownPair(page: SpotTokenPage, choice: string | null): SpotTokenPair | null {
  const rows = page.pairs.data?.rows ?? [];
  return rows.find((row) => row.coin === choice) ?? rows.find((row) => row.coin === page.head.data?.pair) ?? rows[0] ?? null;
}

/** The coin of the pair shown, known from the head alone while the pairs are not read. */
export function shownCoin(page: SpotTokenPage, choice: string | null): string | null {
  return shownPair(page, choice)?.coin ?? page.head.data?.pair ?? null;
}

/** The unit a price of a pair is written in. */
export const quoteName = (pair: SpotTokenPair | null): string => pair?.quote.name ?? "USDC";

/** What the token is for the layout: the base of a pair, only a quote, or in no pair. Unknown while the head is not read. */
export type TokenRole = "base" | "quote" | "none" | "unknown";

export function roleOf(page: SpotTokenPage | null): TokenRole {
  const head = page?.head.data;
  if (!head) return (page?.pairs.data?.rows.length ?? 0) > 0 ? "base" : "unknown";
  if (head.basePairs > 0) return "base";
  return head.quotePairs > 0 ? "quote" : "none";
}

/** Whether a pair is the token's USDC pair, what the perpetual is set against. */
export const isUsdcPair = (pair: SpotTokenPair): boolean => isUsdc(pair.quote);

/** Days from a moment to the read, whole. */
export const daysBefore = (at: number, readAt: number): number => Math.max(0, Math.floor((readAt - at) / DAY_MS));

/** The figures of the candles of a window: the change from the first open to the last close, the extremes, the volume. */
export interface CandleFacts {
  change: number | null;
  high: SpotCandle;
  low: SpotCandle;
  volume: number;
  last: number;
  /** The start of the first period with a trade. */
  firstAt: number;
}

/** Whether a pair's first trade falls more than a day into its window: the figures then cover less than the window's name says. */
export const startsLate = (firstAt: number, windowMs: number, to: number): boolean => firstAt - (to - windowMs) > DAY_MS;

export function candleFacts(rows: readonly SpotCandle[]): CandleFacts | null {
  const traded = rows.filter((candle) => candle.n > 0);
  if (traded.length === 0) return null;
  let high = traded[0];
  let low = traded[0];
  let volume = 0;
  for (const candle of traded) {
    if (candle.h > high.h) high = candle;
    if (candle.l < low.l) low = candle;
    volume += candle.v;
  }
  const first = traded[0].o;
  const last = traded[traded.length - 1].c;
  return { change: first > 0 ? last / first - 1 : null, high, low, volume, last, firstAt: traded[0].t };
}

/** A holder's part of the balances held. One that is not the whole is never written `100.0%`. */
export const holderShare = (balance: number, total: number): string => (balance < total && balance / total >= 0.9995 ? ">99.9%" : formatShareFine(balance, total));
