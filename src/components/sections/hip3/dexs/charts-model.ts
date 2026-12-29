import type { Hip3HistoryData } from "@/services/hip3";
import { medianOf, turnoverOf, TURNOVER_OI_FLOOR_USD } from "../shared/turnover";

/** The pure model of the chart of the HIP-3 DEXs tab. An unknown figure is `null`, never 0. */

/** One line a colour of the page: the DEXs past this count are said, not drawn. */
export const TURNOVER_LINES = 4;

export interface DexTurnoverLine {
  dex: string;
  /** One value per day of `days`. */
  values: Array<number | null>;
  /** The latest day that has a value. */
  last: { day: string; value: number } | null;
  median: number | null;
  points: number;
}

export interface DexTurnover {
  /** The full UTC days drawn, from the first one any DEX has a row for. */
  days: string[];
  lines: DexTurnoverLine[];
  /** DEXs with rows whose open interest never reached the floor. */
  underFloor: string[];
  /** Days of a drawn DEX left as gaps because its open interest was under the floor. */
  underFloorDays: number;
  /** Halted DEXs that have rows in the window: not drawn. */
  halted: number;
  /** DEXs that could be drawn past the colours of the page. */
  beyond: number;
  missingDays: number;
}

/**
 * The turnover of each DEX that is not halted, day by day. The day in progress is left out. A day under the open interest
 * floor, or with no row, is a gap. `order` is the colour order of the page; DEXs it does not name follow by volume.
 */
export function dexTurnover(data: Hip3HistoryData, order: readonly string[], floorUsd = TURNOVER_OI_FLOOR_USD): DexTurnover {
  const running = data.incomplete?.day;
  const kept = data.days.flatMap((day, index) => (day === running ? [] : [index]));
  const rowed = data.dexes.filter((series) => series.volumeUsd.length === data.days.length && series.oiUsd.length === data.days.length);
  const has = (series: (typeof rowed)[number], index: number) => series.volumeUsd[index] !== null && series.oiUsd[index] !== null;
  const first = kept.findIndex((index) => rowed.some((series) => series.status !== "halted" && has(series, index)));
  const indexes = first < 0 ? [] : kept.slice(first);
  const days = indexes.map((index) => data.days[index]);
  const volumeOf = (series: (typeof rowed)[number]) => indexes.reduce((sum, index) => sum + (series.volumeUsd[index] ?? 0), 0);
  const rank = (dex: string) => (order.indexOf(dex) < 0 ? order.length : order.indexOf(dex));

  const active = rowed.filter((series) => series.status !== "halted" && indexes.some((index) => has(series, index))).sort((a, b) => rank(a.dex) - rank(b.dex) || volumeOf(b) - volumeOf(a) || a.dex.localeCompare(b.dex));
  const read = active.map((series) => {
    const values = indexes.map((index) => turnoverOf(series.volumeUsd[index], series.oiUsd[index], floorUsd));
    const present = values.filter((value): value is number => value !== null);
    let last: DexTurnoverLine["last"] = null;
    values.forEach((value, at) => {
      if (value !== null) last = { day: days[at], value };
    });
    const under = indexes.filter((index) => has(series, index) && (series.oiUsd[index] as number) < floorUsd).length;
    return { line: { dex: series.dex, values, last: last as DexTurnoverLine["last"], median: medianOf(present), points: present.length }, under };
  });
  const drawable = read.filter((entry) => entry.line.points > 0);
  const shown = drawable.slice(0, TURNOVER_LINES);
  return {
    days,
    lines: shown.map((entry) => entry.line),
    underFloor: read.filter((entry) => entry.line.points === 0 && entry.under > 0).map((entry) => entry.line.dex),
    underFloorDays: shown.reduce((sum, entry) => sum + entry.under, 0),
    halted: rowed.filter((series) => series.status === "halted" && kept.some((index) => has(series, index))).length,
    beyond: drawable.length - shown.length,
    missingDays: data.coverage.missingDays,
  };
}
