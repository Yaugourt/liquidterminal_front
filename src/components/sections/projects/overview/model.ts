import type { Block, ProjectsBatches, ProjectsCategoryRow, ProjectsOverview } from "@/services/projects";

/**
 * The pure model of the Projects Overview: what the panels and the Report take from the answer, with no React in it.
 * A figure that was not read is `null`, never 0.
 */

const blocksOf = (data: ProjectsOverview): ReadonlyArray<Block<unknown>> => [data.glance, data.byCategory, data.batches, data.byValue];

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

/** The rows of the largest creation days, and how many days that is (at most `n`). */
export function largestDays(batches: ProjectsBatches, n = 3): { days: number; added: number } {
  const top = [...batches.rows].sort((a, b) => b.added - a.added).slice(0, n);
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
