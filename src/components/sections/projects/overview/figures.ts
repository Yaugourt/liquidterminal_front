import type { ProjectsHistory, ProjectsIndexRow, ProjectsWeekRow } from "@/services/projects";
import { medianOf } from "../../builder-codes/shared/median";

export { medianOf };

/* What the charts of the Overview take from its blocks. Pure arithmetic; a figure that was not read is null, never 0. */

/** Under this much TVL, one day of fees says more about a rounding than about the project. */
export const EARN_FLOOR_USD = 100_000;

export interface EarnRow {
  row: ProjectsIndexRow;
  /** The fees of one day for each million dollars of TVL. */
  perMillion: number;
}

/** The rule of the whole section: fees above zero over 24 hours. */
const earnsFees = (row: ProjectsIndexRow) => row.fees24h !== null && row.fees24h > 0;

/** The projects by what a million dollars of TVL brings them in fees, the most first. A project without one of the two figures is left out, and counted. */
export function earnRows(rows: readonly ProjectsIndexRow[]): { rows: EarnRow[]; withFees: number; noFees: number; small: number } {
  const withFees = rows.filter(earnsFees);
  const large = withFees.filter((row) => row.hlTvl >= EARN_FLOOR_USD);
  return {
    rows: large.map((row) => ({ row, perMillion: ((row.fees24h as number) / row.hlTvl) * 1_000_000 })).sort((a, b) => b.perMillion - a.perMillion),
    withFees: withFees.length,
    noFees: rows.length - withFees.length,
    small: withFees.length - large.length,
  };
}

/** A weekly change this large takes the full strength of a cell: past it, one project would leave the others pale. */
export const WEEK_FULL = 0.2;

/** What a project did over a week. `price`: dollars and HYPE disagree, so the price of HYPE alone may explain the change. */
export type WeekSide = "gained" | "lost" | "price";

export interface WeekMove {
  side: WeekSide;
  /** The change in dollars and the change counted in HYPE, fractions. */
  usd: number;
  hype: number;
  /** The smaller of the two: what moved beyond HYPE's price, for a project that holds HYPE, stablecoins or both. */
  size: number;
}

/**
 * Week `index` of a project. What it holds is not known: dollars that stay put rise in HYPE when its price falls, HYPE
 * that stays put falls in dollars. So it gained only when it is up in both counts, and lost only when it is down in both.
 * HYPE's price alone cannot do that; the price of another coin it holds (BTC, ETH) can, so this is value, not deposits.
 * Null without a figure.
 */
export function weekMove(row: ProjectsWeekRow, index: number): WeekMove | null {
  const [hype, from, to] = [row.changes[index], row.usd[index], row.usd[index + 1]];
  if (hype == null || from == null || to == null || from <= 0) return null;
  const usd = to / from - 1;
  const side = usd > 0 && hype > 0 ? "gained" : usd < 0 && hype < 0 ? "lost" : "price";
  return { side, usd, hype, size: Math.min(Math.abs(usd), Math.abs(hype)) };
}

export interface WeekCount {
  up: number;
  down: number;
  /** Those the price of HYPE alone may explain. */
  price: number;
  read: number;
}

/** How many projects gained and lost over week `index`, in dollars and in HYPE. */
export function weekCount(rows: readonly ProjectsWeekRow[], index: number): WeekCount {
  const moves = rows.map((row) => weekMove(row, index)).filter((move): move is WeekMove => move !== null);
  const of = (side: WeekSide) => moves.filter((move) => move.side === side).length;
  return { up: of("gained"), down: of("lost"), price: of("price"), read: moves.length };
}

/** The last week of the history. Null when no project has a figure for it: "0 of 0" would read as a count. */
export function lastWeek({ weeks, weekDays }: Pick<ProjectsHistory, "weeks" | "weekDays">): WeekCount | null {
  if (weekDays.length < 2) return null;
  const count = weekCount(weeks, weekDays.length - 2);
  return count.read === 0 ? null : count;
}

/** The projects of the history nearest to their best day and furthest from it. */
export function peaksView(data: ProjectsHistory, most: number) {
  // The largest by value today: a list of the nearest alone would hide the ones that fell.
  const kept = new Set([...data.peaks].sort((a, b) => b.nowUsd - a.nowUsd).slice(0, most));
  const rows = data.peaks.filter((row) => kept.has(row));
  return { rows, near: data.peaks.filter((row) => row.share >= 0.9).length, half: data.peaks.filter((row) => row.share < 0.5).length, median: medianOf(data.peaks.map((row) => row.share)) };
}
