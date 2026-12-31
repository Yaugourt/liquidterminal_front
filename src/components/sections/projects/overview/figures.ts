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

/** The projects by what a million dollars of TVL brings them in fees, the most first. A project without one of the two figures is left out, and counted. */
export function earnRows(rows: readonly ProjectsIndexRow[]): { rows: EarnRow[]; noFees: number; small: number } {
  const withFees = rows.filter((row) => row.fees24h !== null);
  const large = withFees.filter((row) => row.hlTvl >= EARN_FLOOR_USD);
  return {
    rows: large.map((row) => ({ row, perMillion: ((row.fees24h as number) / row.hlTvl) * 1_000_000 })).sort((a, b) => b.perMillion - a.perMillion),
    noFees: rows.length - withFees.length,
    small: withFees.length - large.length,
  };
}

/** A weekly change this large takes the full strength of a cell: past it, one project would leave the others pale. */
export const WEEK_FULL = 0.2;

export interface WeekCount {
  up: number;
  down: number;
  read: number;
}

/** How many projects gained and lost over week `index`, counted in HYPE. */
export function weekCount(rows: readonly ProjectsWeekRow[], index: number): WeekCount {
  const changes = rows.map((row) => row.changes[index]).filter((value): value is number => value != null);
  return { up: changes.filter((value) => value > 0).length, down: changes.filter((value) => value < 0).length, read: changes.length };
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
