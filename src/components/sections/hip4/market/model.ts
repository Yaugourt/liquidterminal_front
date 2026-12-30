import type { Hip4Candle, Hip4FillRow, Hip4MarketOutcome, Hip4MarketPage } from "@/services/hip4";

/**
 * The pure model of the page of one market: the chosen outcome, the outcomes drawn, the trades one line each, and what
 * the candles say over a range. A figure that was not read is `null`, never 0.
 */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/* ------------------------------------------------------------------ */
/* Outcomes                                                            */
/* ------------------------------------------------------------------ */

/** The outcome the page opens on: the named outcome asked for, else the one the back leads with. */
export function openingOutcome(page: Hip4MarketPage): number | null {
  const data = page.outcomes.data;
  if (!data) return null;
  const asked = page.asked.kind === "outcome" && data.rows.some((row) => row.outcomeId === page.asked.id) ? page.asked.id : null;
  return asked ?? data.leadOutcomeId;
}

export const outcomeOf = (rows: readonly Hip4MarketOutcome[], id: number | null): Hip4MarketOutcome | null => rows.find((row) => row.outcomeId === id) ?? null;

/** The fallback ("Other") has a row only when contracts were traded on it, or when they are not known, or when it is chosen. */
export const drawnOutcomes = (rows: readonly Hip4MarketOutcome[], chosen: number | null): Hip4MarketOutcome[] =>
  rows.filter((row) => !row.fallback || row.contracts24h === null || row.contracts24h > 0 || row.outcomeId === chosen);

/** True when at least one side of one outcome has a last price: a column with none is not drawn. */
export const anyPrice = (rows: readonly Hip4MarketOutcome[]): boolean => rows.some((row) => row.sides.some((side) => side.price.value !== null));

/** The name of an outcome of a question, or its number. */
export const outcomeName = (row: Pick<Hip4MarketOutcome, "name" | "outcomeId">): string => row.name ?? `Outcome ${row.outcomeId}`;

/** The name of a side, or its place. */
export const sideName = (row: Hip4MarketOutcome, side: 0 | 1): string => row.sides[side].name ?? (side === 0 ? "First side" : "Second side");

/* ------------------------------------------------------------------ */
/* Trades                                                              */
/* ------------------------------------------------------------------ */

/** One trade: the two lines of a trade share their `tid`. */
export interface Hip4Trade {
  key: string;
  /** The taker's line when the source says which it is, else the first side's. */
  line: Hip4FillRow;
  /** True when `line` is known to be the side that took the trade. */
  taken: boolean;
}

/** One line per trade, newest first, from the lines of each side. A line without a `tid` stands alone. */
export function tradesOf(rows: readonly Hip4FillRow[]): Hip4Trade[] {
  const groups = new Map<string, Hip4FillRow[]>();
  rows.forEach((row, index) => {
    const key = row.tid === null ? `line-${index}-${row.time}` : `${row.tid}-${row.time}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  });
  return [...groups.entries()].map(([key, lines]) => {
    const taker = lines.find((line) => line.crossed === true);
    return { key, line: taker ?? lines.find((line) => line.outcomeSide === 0) ?? lines[0], taken: taker !== undefined };
  });
}

/* ------------------------------------------------------------------ */
/* Candles                                                             */
/* ------------------------------------------------------------------ */

export type CandleRange = "24h" | "7d" | "all";

/** The first hour a range holds: the one its start falls in, so that the hours of the panels drawn from it agree. */
export const rangeStart = (range: Exclude<CandleRange, "all">, readAt: number): number => Math.floor((readAt - (range === "24h" ? DAY_MS : 7 * DAY_MS)) / HOUR_MS) * HOUR_MS;

/** The candles of the range, counted back from the reading. */
export function rangeCandles(rows: readonly Hip4Candle[], range: CandleRange, readAt: number): Hip4Candle[] {
  if (range === "all") return [...rows];
  const from = rangeStart(range, readAt);
  return rows.filter((candle) => candle.t >= from);
}

export interface CandleFacts {
  /** The last close minus the first open, and both. */
  change: number;
  first: number;
  last: number;
  high: number;
  low: number;
  contracts: number;
  trades: number;
  /** Hours with a trade. */
  traded: number;
  from: number;
  to: number;
}

/**
 * What the hours with a trade say. An hour without a trade is absent from the source or given flat with no volume: it is
 * not a price anybody paid, so it is left out of the figures. `null` when no hour has a trade.
 */
export function candleFacts(rows: readonly Hip4Candle[]): CandleFacts | null {
  const traded = rows.filter((candle) => candle.n > 0);
  if (traded.length === 0) return null;
  const first = traded[0].o;
  const last = traded[traded.length - 1].c;
  return {
    change: last - first,
    first,
    last,
    high: Math.max(...traded.map((candle) => candle.h)),
    low: Math.min(...traded.map((candle) => candle.l)),
    contracts: traded.reduce((sum, candle) => sum + candle.v, 0),
    trades: traded.reduce((sum, candle) => sum + candle.n, 0),
    traded: traded.length,
    from: traded[0].t,
    to: traded[traded.length - 1].t,
  };
}

export interface DayCandle extends CandleFacts {
  /** The first instant of the UTC day. */
  day: number;
}

/** The hours summed by UTC day, the latest day first, `count` days at most: only the days with a trade. */
export function dayCandles(rows: readonly Hip4Candle[], count: number): DayCandle[] {
  const days = new Map<number, Hip4Candle[]>();
  for (const candle of rows) {
    const day = Math.floor(candle.t / DAY_MS) * DAY_MS;
    const held = days.get(day);
    if (held) held.push(candle);
    else days.set(day, [candle]);
  }
  return [...days.entries()]
    .sort(([a], [b]) => b - a)
    .flatMap(([day, hours]) => {
      const facts = candleFacts(hours);
      return facts ? [{ day, ...facts }] : [];
    })
    .slice(0, count);
}
