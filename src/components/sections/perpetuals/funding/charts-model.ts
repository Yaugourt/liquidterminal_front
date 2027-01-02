import type { FundingAverageRow, FundingAverages, FundingHeatGrid, FundingWindow } from "@/services/perps";
import { dotDomain, median, pastScale } from "../markets/charts-model";

/** The two charts of the Funding tab, worked out from the answers the page already holds. Pure: no read of its own. */

/* ------------------------------------------------------------------ */
/* Share of markets where longs pay                                    */
/* ------------------------------------------------------------------ */

/** An hour is drawn when this part of the markets with a history have a rate in it: a few markets are not the board. */
export const HOUR_FLOOR = 0.5;
/** Under this many hours there is no line. */
export const SHARE_MIN_HOURS = 5;
const HOURS_PER_DAY = 24;

export interface LongsHour {
  time: number;
  /** Markets with a rate that hour, and of them those where longs pay. */
  markets: number;
  longs: number;
  /** longs / markets; null for an hour read from too few markets. */
  share: number | null;
}

export interface LongsShare {
  hours: LongsHour[];
  /** Markets of the grid, and of them those with a rate somewhere in the window. */
  gridMarkets: number;
  withData: number;
  /** Hours drawn, of them those above one half, and the hours left as a gap. */
  drawn: number;
  aboveHalf: number;
  missing: number;
  /** Mean of the drawn hours, the newest drawn hour, the lowest and the highest. */
  average: number | null;
  last: LongsHour | null;
  lowest: LongsHour | null;
  highest: LongsHour | null;
}

/** For each hour of the last `days` days of the grid, the share of its markets where longs pay (a rate above zero). */
export function longsShare(grid: FundingHeatGrid, days: number): LongsShare {
  const from = Math.max(0, grid.times.length - days * HOURS_PER_DAY);
  const withData = grid.markets.filter((market) => market.rates.slice(from).some((rate) => rate !== null)).length;
  const hours = grid.times.slice(from).map((time, index): LongsHour => {
    let markets = 0;
    let longs = 0;
    for (const market of grid.markets) {
      const rate = market.rates[from + index];
      if (rate === null || rate === undefined) continue;
      markets += 1;
      if (rate > 0) longs += 1;
    }
    return { time, markets, longs, share: markets > 0 && markets >= withData * HOUR_FLOOR ? longs / markets : null };
  });
  const drawn = hours.filter((hour): hour is LongsHour & { share: number } => hour.share !== null);
  return {
    hours,
    gridMarkets: grid.markets.length,
    withData,
    drawn: drawn.length,
    aboveHalf: drawn.filter((hour) => hour.share > 0.5).length,
    missing: hours.length - drawn.length,
    average: drawn.length === 0 ? null : drawn.reduce((sum, hour) => sum + hour.share, 0) / drawn.length,
    last: drawn.at(-1) ?? null,
    lowest: drawn.reduce<(typeof drawn)[number] | null>((low, hour) => (low === null || hour.share <= low.share ? hour : low), null),
    highest: drawn.reduce<(typeof drawn)[number] | null>((high, hour) => (high === null || hour.share >= high.share ? hour : high), null),
  };
}

/* ------------------------------------------------------------------ */
/* Today against the longer averages                                   */
/* ------------------------------------------------------------------ */

export const AVERAGE_LANES: ReadonlyArray<{ window: FundingWindow; label: string }> = [
  { window: "24h", label: "24 hours" },
  { window: "7d", label: "7 days" },
  { window: "30d", label: "30 days" },
];
/** Under this many markets there is no spread to draw. */
export const AVERAGE_MIN_MARKETS = 5;

export interface AveragePoint {
  id: string;
  /** Average funding of the window, percent a year. */
  value: number;
}

export interface AverageSpread {
  lanes: Array<{ window: FundingWindow; label: string; points: AveragePoint[]; median: number }>;
  /** The rows that have an average in all three windows: the same markets in every lane. */
  markets: AverageRates[];
  /** Markets of the answer left out: one window at least is under the coverage floor. */
  leftOut: number;
  domain: [number, number];
  /** Dots outside the scale, all lanes together. */
  past: number;
  /** Markets whose 24 h average is further from zero than the 7 day one, and than the 30 day one. */
  further: { week: number; month: number };
}

export type AverageRates = { id: string } & Record<FundingWindow, number>;

const inAll = (row: FundingAverageRow): AverageRates | null => {
  const day = row["24h"].avgYr;
  const week = row["7d"].avgYr;
  const month = row["30d"].avgYr;
  return day === null || week === null || month === null ? null : { id: row.id, "24h": day, "7d": week, "30d": month };
};

export function averageSpread(block: FundingAverages): AverageSpread {
  const markets = block.rows.flatMap((row) => inAll(row) ?? []);
  const lanes = markets.length === 0 ? [] : AVERAGE_LANES.map((lane) => ({ ...lane, points: markets.map((row) => ({ id: row.id, value: row[lane.window] })), median: median(markets.map((row) => row[lane.window])) as number }));
  const values = lanes.flatMap((lane) => lane.points.map((point) => point.value));
  const domain = dotDomain(values);
  const furtherThan = (window: FundingWindow) => markets.filter((row) => Math.abs(row["24h"]) > Math.abs(row[window])).length;
  return { lanes, markets, leftOut: block.rows.length - markets.length, domain, past: pastScale(values, domain), further: { week: furtherThan("7d"), month: furtherThan("30d") } };
}
