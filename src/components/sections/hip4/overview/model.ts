import type { Block, Hip4ByCategory, Hip4ByDeployer, Hip4MarketRow, Hip4Overview } from "@/services/hip4";

/**
 * The pure model of the HIP-4 Overview: what the panels and the Report take from the answer, with no React in it. A figure
 * that was not read is `null`, never 0; a true 0 stays 0.
 */

/** The blocks the page draws (the three the back has not built are never read). */
const blocksOf = (data: Hip4Overview): ReadonlyArray<Block<unknown>> => [data.glance, data.mostTraded, data.byCategory, data.byDeployer, data.closingSoon];

const readTimes = (data: Hip4Overview) => blocksOf(data).flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));

/**
 * The newest read time among the blocks that have figures and the read of the market list: what the top bar shows, so it
 * is never older than a panel. A block's own read time is its oldest input, and the template registry behind the titles
 * is read once an hour: without the list's read time the bar would show that hour while the counts are a minute old.
 */
export function newestReadAt(data: Hip4Overview): number | null {
  const times = readTimes(data);
  if (times.length > 0 && data.asOf.marketsAt !== null) times.push(data.asOf.marketsAt);
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function oldestReadAt(data: Hip4Overview): number | null {
  const times = readTimes(data);
  return times.length === 0 ? null : Math.min(...times);
}

/** True when no row has a value for a column: the column is folded away instead of drawing an en dash on every row. */
export const columnEmpty = <T,>(rows: readonly T[], value: (row: T) => unknown): boolean => rows.length > 0 && rows.every((row) => value(row) == null);

/** The sum of a figure over rows, or null when any row lacks it (a partial sum is not a figure). */
export function sumOf(rows: readonly Hip4MarketRow[], value: (row: Hip4MarketRow) => number | null): number | null {
  let sum = 0;
  for (const row of rows) {
    const part = value(row);
    if (part === null) return null;
    sum += part;
  }
  return rows.length === 0 ? null : sum;
}

/** The two measures the most traded markets are ranked by. */
export type Measure = "contracts" | "collateral";

export const MEASURES: ReadonlyArray<{ value: Measure; label: string; words: string }> = [
  { value: "contracts", label: "Contracts", words: "contracts" },
  { value: "collateral", label: "Collateral", words: "collateral" },
];

/** What the Most traded panel states about its ten rows: the sum of the measure and of the other one, with their share of all. */
export interface TopFigures {
  /** The sum of the ranked measure over the rows, and its share of the whole. */
  main: { value: number | null; share: number | null };
  /** The sum of the other measure over the same rows, and its share of the whole. */
  other: { value: number | null; share: number | null };
}

/** The ten markets' figures against the totals of the ribbon; a total that is not read gives no share. */
export function topFigures(rows: readonly Hip4MarketRow[], measure: Measure, totals: { contracts: number | null; collateral: number | null } | null): TopFigures {
  const contracts = sumOf(rows, (row) => row.contracts24h);
  const collateral = sumOf(rows, (row) => row.collateralUsdc);
  const share = (part: number | null, whole: number | null | undefined) => (part !== null && whole != null && whole > 0 ? part / whole : null);
  const contractsFigure = { value: contracts, share: share(contracts, totals?.contracts) };
  const collateralFigure = { value: collateral, share: share(collateral, totals?.collateral) };
  return measure === "contracts" ? { main: contractsFigure, other: collateralFigure } : { main: collateralFigure, other: contractsFigure };
}

/** The category and deployer tables share one shape: a name and the sums of a group. */
export type WhereView = "category" | "deployer";

/** The row of a group with the most of a measure, or null when no row has a figure. Ties keep the order the back gave. */
export function leader<T>(rows: readonly T[], value: (row: T) => number | null): T | null {
  let best: T | null = null;
  let bestValue = -Infinity;
  for (const row of rows) {
    const figure = value(row);
    if (figure !== null && figure > bestValue) {
      best = row;
      bestValue = figure;
    }
  }
  return best;
}

/** The largest group by contracts, for the sentence of a Capture or a finding; null when the contracts are not read or are 0. */
export function topCategory(block: Block<Hip4ByCategory>) {
  const row = block.data ? leader(block.data.rows, (entry) => entry.contracts24h) : null;
  return row && row.shareOfContracts !== null && row.contracts24h !== null && row.contracts24h > 0 ? row : null;
}

/** The deployer with the most contracts; null when the contracts are not read or are 0. */
export function topDeployer(block: Block<Hip4ByDeployer>) {
  const row = block.data ? leader(block.data.rows, (entry) => entry.contracts24h) : null;
  return row && row.shareOfContracts !== null && row.contracts24h !== null && row.contracts24h > 0 ? row : null;
}
