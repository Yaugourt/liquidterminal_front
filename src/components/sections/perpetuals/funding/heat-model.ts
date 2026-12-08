import type { FundingBasis, FundingHeatDays, FundingHeatGrid, FundingHeatMarket, FundingHistoryDays, FundingHourlySeries } from "@/services/perps";

/**
 * The figures of the heat grid and of one market's history, worked out from the two answers of the hourly
 * funding routes and nothing else. Pure and typed: a component only draws what is here. An hour with no rate is
 * `null`, never 0; a share over no hour is `null`. Funding is not a direction, so no figure carries a good or
 * bad meaning, only a side (a positive rate means longs pay shorts).
 */

/** Hours in a day: a window of `days` days holds `days * 24` hourly cells. */
const HOURS_PER_DAY = 24;
/** A rate is annualised as an hourly rate times 24 times 365, in percent: the same figure as `formatFundingYear`. */
export const annualPercent = (hourlyRate: number) => hourlyRate * HOURS_PER_DAY * 365 * 100;

/* ------------------------------------------------------------------ */
/* The heat grid                                                       */
/* ------------------------------------------------------------------ */

export const HEAT_WINDOWS: ReadonlyArray<{ value: FundingHeatDays; label: string; words: string }> = [
  { value: 7, label: "7d", words: "7 days" },
  { value: 14, label: "14d", words: "14 days" },
];

/** The annual rate, in percent, at which a cell is drawn at full strength; a larger rate is drawn the same. */
export const HEAT_FULL_PERCENT = 100;

/** The side of a cell and how strongly it is drawn, 0 to 1 (a square-root scale, so the usual 11 % a year is visible beside +-100 %). */
export interface HeatLevel {
  side: "longs" | "shorts" | "zero";
  strength: number;
}

/** How one hourly rate is drawn. The scale is shared by the cells, the legend and the checks. */
export function heatLevel(rate: number): HeatLevel {
  const percent = annualPercent(rate);
  if (percent === 0) return { side: "zero", strength: 0 };
  return { side: percent > 0 ? "longs" : "shorts", strength: Math.min(1, Math.sqrt(Math.abs(percent) / HEAT_FULL_PERCENT)) };
}

/** One row of the grid, cut to the window. */
export interface HeatRow {
  id: string;
  name: string;
  dex: string | null;
  oiUsd: number | null;
  /** One rate per hour of the window, `null` where the hour has none. */
  rates: ReadonlyArray<number | null>;
  /** One flag per hour: the rate is the paid one (false for a sampled rate or none). */
  paid: ReadonlyArray<boolean>;
  basis: FundingBasis | null;
  /** Hours with a rate, of them the paid ones, and the share of the window they make. */
  hours: number;
  paidHours: number;
  coverage: number;
  /** False for a market of the grid that has no rate at all in the window: its row is drawn as "No data", never as zero. */
  hasData: boolean;
}

export interface HeatFigures {
  days: FundingHeatDays;
  /** Hour labels of the window, epoch ms, oldest first. */
  times: number[];
  rows: HeatRow[];
  /** Cells that hold a rate, over all rows. */
  filled: number;
  /** Rows with at least one rate. */
  withData: number;
  /** The basis the whole grid shares, `mixed` otherwise; null when no row has a rate. */
  basis: FundingBasis | null;
}

const basisOf = (hours: number, paidHours: number): FundingBasis | null => (hours === 0 ? null : paidHours === hours ? "paid" : paidHours === 0 ? "sampled" : "mixed");

function heatRow(market: FundingHeatMarket, from: number, length: number): HeatRow {
  const rates = market.rates.slice(from, from + length);
  const flags = market.paid.slice(from, from + length);
  const paid = rates.map((rate, index) => rate !== null && flags[index] === "1");
  const hours = rates.filter((rate) => rate !== null).length;
  const paidHours = paid.filter(Boolean).length;
  return {
    id: market.id,
    name: market.name,
    dex: market.dex,
    oiUsd: market.oiUsd,
    rates,
    paid,
    basis: basisOf(hours, paidHours),
    hours,
    paidHours,
    coverage: length === 0 ? 0 : hours / length,
    hasData: hours > 0,
  };
}

/**
 * The grid of a window. The backend's window is the longest one it holds; a shorter one is the end of the same
 * arrays (that is how the backend cuts it), so the page cuts it here instead of reading twice. Every figure of a
 * row is worked out again over the cut.
 */
export function heatFigures(grid: FundingHeatGrid, days: FundingHeatDays): HeatFigures {
  const wanted = days * HOURS_PER_DAY;
  const length = Math.min(wanted, grid.times.length);
  const from = grid.times.length - length;
  const rows = grid.markets.map((market) => heatRow(market, from, length));
  const withData = rows.filter((row) => row.hasData);
  const bases = [...new Set(withData.map((row) => row.basis))];
  return {
    days,
    times: grid.times.slice(from),
    rows,
    filled: rows.reduce((sum, row) => sum + row.hours, 0),
    withData: withData.length,
    basis: bases.length === 0 ? null : bases.length === 1 ? bases[0] : "mixed",
  };
}

/** Markets of the grid that have no rate in the window: they are drawn as "No data". */
export const rowsWithoutData = (figures: HeatFigures): number => figures.rows.length - figures.withData;

/** What the foot and the legend say about how the hourly rates were made. */
export function heatBasisWords(basis: FundingBasis | null): string | null {
  if (basis === "paid") return "Paid rates";
  if (basis === "sampled") return "Sampled rates";
  if (basis === "mixed") return "Paid and sampled rates";
  return null;
}

/** The day marks of the time axis: the index of every hour that starts a UTC day, and that hour. */
export function dayMarks(times: readonly number[]): Array<{ index: number; time: number }> {
  return times.flatMap((time, index) => (new Date(time).getUTCHours() === 0 ? [{ index, time }] : []));
}

/** What a cell says: the market, the hour, the rate per hour and per year, and whether it was paid or sampled. */
export interface HeatCellFacts {
  market: string;
  /** The hour the rate belongs to, epoch ms. */
  time: number;
  rate: number | null;
  /** `Paid`, `Sampled` or null when the hour has no rate. */
  source: "Paid" | "Sampled" | null;
  side: HeatLevel["side"] | null;
}

export function heatCellFacts(row: HeatRow, times: readonly number[], index: number): HeatCellFacts {
  const rate = row.rates[index];
  return {
    market: row.id,
    time: times[index],
    rate,
    source: rate === null ? null : row.paid[index] ? "Paid" : "Sampled",
    side: rate === null ? null : heatLevel(rate).side,
  };
}

/** The words for a side, in the tip and the Report: a positive rate means longs pay. */
export const SIDE_WORDS: Record<HeatLevel["side"], string> = { longs: "Longs pay", shorts: "Shorts pay", zero: "At zero" };

/** The hours, over all the markets that have a history, where longs paid: for the Report's finding. */
export interface HeatBalance {
  /** Markets with at least one rate in the window. */
  markets: number;
  /** Hours with a rate over all those markets, and of them the hours where longs paid, shorts paid, or the rate was zero. */
  hours: number;
  longsPaid: number;
  shortsPaid: number;
  atZero: number;
}

export function heatBalance(figures: HeatFigures): HeatBalance {
  let longsPaid = 0;
  let shortsPaid = 0;
  let atZero = 0;
  for (const row of figures.rows) {
    for (const rate of row.rates) {
      if (rate === null) continue;
      if (rate > 0) longsPaid += 1;
      else if (rate < 0) shortsPaid += 1;
      else atZero += 1;
    }
  }
  return { markets: figures.withData, hours: longsPaid + shortsPaid + atZero, longsPaid, shortsPaid, atZero };
}

/* ------------------------------------------------------------------ */
/* One market's history                                                */
/* ------------------------------------------------------------------ */

export const HISTORY_WINDOWS: ReadonlyArray<{ value: FundingHistoryDays; label: string; words: string }> = [
  { value: 7, label: "7d", words: "7 days" },
  { value: 14, label: "14d", words: "14 days" },
  { value: 30, label: "30d", words: "30 days" },
  { value: 90, label: "90d", words: "90 days" },
];

/** A rate and the hour it belongs to. */
export interface TimedRate {
  rate: number;
  time: number;
}

export interface HistoryFigures {
  /** Hour labels and the annual percent of each hour (`null` where the hour has no rate): what the line draws. */
  times: number[];
  percents: Array<number | null>;
  paid: boolean[];
  /** The latest hour that has a rate (the last closed hour; the hour in progress is the Funding tab's live figure). */
  last: TimedRate | null;
  /** Mean of the hourly rates that have a value. */
  average: number | null;
  highest: TimedRate | null;
  lowest: TimedRate | null;
  /** Hours where longs paid, over the hours with a rate. */
  longsPaid: number;
  hours: number;
  /** Hours of the window and the share that has a rate. */
  windowHours: number;
  coverage: number;
  paidHours: number;
  basis: FundingBasis | null;
  /** Missing hours after the first rate: the line breaks there. */
  missingHours: number;
  /** True when the hourly table starts after the window does (hours before its first rate are not gaps). */
  startsLate: boolean;
}

/** The figures of one market's series. A market with no rate in the window has every figure `null` and its line empty. */
export function historyFigures(series: FundingHourlySeries): HistoryFigures {
  const timed: TimedRate[] = [];
  series.rates.forEach((rate, index) => {
    if (rate !== null) timed.push({ rate, time: series.times[index] });
  });
  const total = timed.reduce((sum, point) => sum + point.rate, 0);
  const extreme = (pick: (a: TimedRate, b: TimedRate) => boolean) => timed.reduce<TimedRate | null>((best, point) => (best === null || pick(point, best) ? point : best), null);
  return {
    times: series.times,
    percents: series.rates.map((rate) => (rate === null ? null : annualPercent(rate))),
    paid: series.rates.map((rate, index) => rate !== null && series.paid[index] === "1"),
    last: timed.at(-1) ?? null,
    average: timed.length === 0 ? null : total / timed.length,
    // The latest hour wins a tie, so "highest" names the most recent time the rate stood there.
    highest: extreme((a, b) => a.rate >= b.rate),
    lowest: extreme((a, b) => a.rate <= b.rate),
    longsPaid: timed.filter((point) => point.rate > 0).length,
    hours: timed.length,
    windowHours: series.coverage.hours,
    coverage: series.coverage.hours === 0 ? 0 : series.coverage.present / series.coverage.hours,
    paidHours: series.paidHours,
    basis: series.basis,
    missingHours: series.coverage.missingHours,
    startsLate: series.coverage.firstHourMs !== null && series.coverage.firstHourMs > (series.times[0] ?? 0),
  };
}

/**
 * The marks of the time axis of a history: a UTC midnight every `step` days, the step growing with the window so
 * the labels never touch (7 days: each day; 14: every 2nd; 30: every 5th; 90: every 15th).
 */
export function historyMarks(times: readonly number[], days: FundingHistoryDays): Array<{ index: number; time: number }> {
  const step = days <= 7 ? 1 : days <= 14 ? 2 : days <= 30 ? 5 : 15;
  return dayMarks(times).filter((_, position) => position % step === 0);
}

/** The grid cut to its `count` largest markets that have a rate: the figure of the Report, which has no "Show all". */
export function heatTopRows(figures: HeatFigures, count: number): HeatFigures {
  const rows = figures.rows.filter((row) => row.hasData).slice(0, count);
  return { ...figures, rows, withData: rows.length, filled: rows.reduce((sum, row) => sum + row.hours, 0) };
}
