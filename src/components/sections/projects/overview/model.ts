import type { Block, ProjectsBatches, ProjectsCategoryRow, ProjectsMoveRow, ProjectsMoves, ProjectsOverview } from "@/services/projects";

/**
 * The pure model of the Projects Overview: what the panels and the Report take from the answer, with no React in it.
 * A figure that was not read is `null`, never 0.
 */

const blocksOf = (data: ProjectsOverview): ReadonlyArray<Block<unknown>> => [data.glance, data.byCategory, data.batches, data.byValue, data.moves];

const readTimes = (data: ProjectsOverview) => blocksOf(data).flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));

/** The newest read time among the blocks that have figures: what the top bar shows. */
export function newestReadAt(data: ProjectsOverview): number | null {
  const times = readTimes(data);
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function oldestReadAt(data: ProjectsOverview): number | null {
  const times = readTimes(data);
  return times.length === 0 ? null : Math.min(...times);
}

/** A part over a whole, or null when the whole is 0 or unknown. */
export const shareOf = (part: number, whole: number | null | undefined): number | null => (whole != null && whole > 0 ? part / whole : null);

/** Categories carried by exactly one row. */
export const singleProjectCategories = (rows: readonly ProjectsCategoryRow[]) => rows.filter((row) => row.projects === 1).length;

/**
 * The rows of the largest creation days, and how many days that is (at most `n`). Null when they cannot be known: an
 * older back sends the newest days alone, and one of the largest may be among those it left out.
 */
export function largestDays(batches: ProjectsBatches, n = 3): { days: number; added: number } | null {
  if (!batches.largest && batches.days > batches.rows.length) return null;
  const top = [...(batches.largest ?? batches.rows)].sort((a, b) => b.added - a.added).slice(0, n);
  return { days: top.length, added: top.reduce((sum, row) => sum + row.added, 0) };
}

/** The two orders of the category list. */
export type CategoryOrder = "projects" | "label";

export function sortCategories(rows: readonly ProjectsCategoryRow[], order: CategoryOrder): ProjectsCategoryRow[] {
  const list = [...rows];
  return order === "label" ? list.sort((a, b) => a.label.localeCompare(b.label)) : list.sort((a, b) => b.projects - a.projects || a.label.localeCompare(b.label));
}

/** Whole days between two instants, rounded down. */
export const daysBetween = (from: number, to: number) => Math.max(0, Math.floor((to - from) / 86_400_000));

/** The change of a TVL once HYPE's own is taken out: what it would be counted in HYPE. */
export const againstHype = (change: number, hype: number) => (1 + change) / (1 + hype) - 1;

/** Two changes this close, in points, are read as one move: a value that went with HYPE and little else. */
export const BESIDE_HYPE = 0.02;

/** A change past this, up or down, is held at the edge: one project would squeeze all the others. Its lane still gives the figure. */
const MOVES_MOST = 0.5;
const STEP = 0.1;

/**
 * What the drawing of the moves holds: the rows (the `most` largest by value on a phone, in the order of the answer), the
 * scale in round tens of percent around every dot, zero and HYPE, and how many dots are past it.
 */
export function movesView(data: ProjectsMoves, most = Infinity) {
  const kept = new Set([...data.rows].sort((a, b) => b.toUsd - a.toUsd).slice(0, most));
  const rows: ProjectsMoveRow[] = data.rows.filter((row) => kept.has(row));
  const held = [0, data.hype.change, ...rows.map((row) => Math.min(MOVES_MOST, Math.max(-MOVES_MOST, row.change)))];
  const round = (value: number, to: (n: number) => number) => to(Number((value / STEP).toFixed(6))) * STEP;
  const low = round(Math.min(...held), Math.floor);
  const high = round(Math.max(...held), Math.ceil);
  return {
    rows,
    domain: [low, high > low ? high : low + STEP] as const,
    past: rows.filter((row) => row.change > high || row.change < low).length,
    beside: data.rows.filter((row) => Math.abs(row.change - data.hype.change) <= BESIDE_HYPE).length,
    above: data.rows.filter((row) => row.change > data.hype.change + BESIDE_HYPE).length,
    under: data.rows.filter((row) => row.change < 0).length,
  };
}
