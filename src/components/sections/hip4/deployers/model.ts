import { HIP4_REASON, type Block, type Hip4Deployers, type Hip4DeployersDelegations, type Hip4DeployersFees, type Hip4DeployersShares, type Hip4DeployerTableRow, type Hip4ShareMeasure } from "@/services/hip4";

/**
 * The pure model of the HIP-4 Deployers tab: what the panels and the Report take from the answer, with no React in it.
 * The registry is read, never written: nothing here names a deployer or counts on how many there are. A figure that was
 * not read is `null`, never 0; a true 0 stays 0.
 */

/* ------------------------------------------------------------------ */
/* Read times and block statuses                                       */
/* ------------------------------------------------------------------ */

const readTimes = (data: Hip4Deployers): number[] =>
  [data.glance, data.table, data.shares, data.delegations, data.fees].flatMap((block: Block<unknown>) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));

/** The newest read time among the blocks that have figures: what the top bar shows. */
export function newestReadAt(data: Hip4Deployers): number | null {
  const times = readTimes(data);
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function oldestReadAt(data: Hip4Deployers): number | null {
  const times = readTimes(data);
  return times.length === 0 ? null : Math.min(...times);
}

/**
 * The fees block as the Fee scales panel reads it. The back always marks it `partial` because the fee amounts are not
 * built, and the panel draws none of them: without that reason the block is what its other reasons say.
 */
export function scalesBlock(block: Block<Hip4DeployersFees>): Block<Hip4DeployersFees> {
  if (!block.reasons.includes(HIP4_REASON.feesNotBuilt) || block.status === "unavailable") return block;
  const reasons = block.reasons.filter((reason) => reason !== HIP4_REASON.feesNotBuilt);
  if (block.status !== "partial") return { ...block, reasons };
  const status = reasons.includes(HIP4_REASON.marketsStale) ? "stale" : reasons.length === 0 ? "ok" : "partial";
  return { ...block, status, reasons };
}

/* ------------------------------------------------------------------ */
/* Measures and rows                                                   */
/* ------------------------------------------------------------------ */

export type Measure = "contracts" | "markets" | "collateral";

export const MEASURES: ReadonlyArray<{ value: Measure; label: string; head: string; words: string }> = [
  { value: "contracts", label: "Contracts", head: "Contracts, 24h", words: "contracts, 24h" },
  { value: "markets", label: "Markets", head: "Open markets", words: "open markets" },
  { value: "collateral", label: "Collateral", head: "Collateral, USDC", words: "collateral, USDC" },
];

export const measureValue = (row: Hip4DeployerTableRow, measure: Measure): number | null =>
  measure === "contracts" ? row.contracts24h : measure === "markets" ? row.marketsOpen : row.collateralUsdc;

export const shareMeasure = (shares: Hip4DeployersShares, measure: Measure): Hip4ShareMeasure =>
  measure === "contracts" ? shares.contracts24h : measure === "markets" ? shares.markets : shares.collateralUsdc;

/** The largest first; a value that was not read goes last. Ties: contracts, then collateral, then the name. */
function compareRows(measure: Measure) {
  const rank = (value: number | null) => value ?? -1;
  return (a: Hip4DeployerTableRow, b: Hip4DeployerTableRow) =>
    rank(measureValue(b, measure)) - rank(measureValue(a, measure)) ||
    rank(b.contracts24h) - rank(a.contracts24h) ||
    rank(b.collateralUsdc) - rank(a.collateralUsdc) ||
    a.deployer.localeCompare(b.deployer);
}

export const rankRows = (rows: readonly Hip4DeployerTableRow[], measure: Measure): Hip4DeployerTableRow[] => [...rows].sort(compareRows(measure));

/** The measures that have a figure on at least one row: a measure nothing was read for is not offered. */
export const availableMeasures = (rows: readonly Hip4DeployerTableRow[]) => MEASURES.filter(({ value }) => rows.some((row) => measureValue(row, value) !== null));

/** True when no row has a value for a column: the column is folded away instead of drawing an en dash on every row. */
export const columnEmpty = <T>(rows: readonly T[], value: (row: T) => unknown): boolean => rows.length > 0 && rows.every((row) => value(row) == null);

/** The registry entry with the most of a measure (the protocol is not a deployer); null when none has a figure above 0. */
export function largestDeployer(rows: readonly Hip4DeployerTableRow[], measure: Measure): { row: Hip4DeployerTableRow; value: number } | null {
  const first = rankRows(rows.filter((row) => row.inRegistry), measure)[0];
  const value = first ? measureValue(first, measure) : null;
  return first && value !== null && value > 0 ? { row: first, value } : null;
}

/** A deployer's part of a measure, as the back computed it. */
export const shareOf = (measure: Hip4ShareMeasure | null, deployer: string): number | null => measure?.parts.find((part) => part.deployer === deployer)?.share ?? null;

/** The most and the fewest addresses a registry entry delegated to; null unless every entry's count is known. */
export function delegateRange(rows: readonly Hip4DeployerTableRow[]): { most: number; fewest: number } | null {
  const counts = rows.filter((row) => row.inRegistry).map((row) => row.delegates);
  if (counts.length === 0 || counts.some((count) => count === null)) return null;
  return { most: Math.max(...(counts as number[])), fewest: Math.min(...(counts as number[])) };
}

/** Under this share no bar is drawn: it could not be told from nothing. */
export const BAR_FLOOR = 0.01;

/* ------------------------------------------------------------------ */
/* Delegations                                                         */
/* ------------------------------------------------------------------ */

/** The permissions that only some of a deployer's addresses hold, grouped by how many hold them. */
export interface RightsGap {
  held: number;
  permissions: string[];
}

export interface DelegationLine {
  deployer: string;
  /** Null when the delegations of this entry are not known. */
  holders: Record<string, string[]> | null;
  /** Distinct delegated addresses; null when not known. */
  distinct: number | null;
  /** How many of the permissions every delegated address holds; null when not known or when there is no address. */
  heldByAll: number | null;
  /** Empty when every address holds the same rights. */
  gaps: RightsGap[];
}

export function delegationLines(delegations: Hip4DeployersDelegations): DelegationLine[] {
  const { permissions } = delegations;
  return delegations.rows.map(({ deployer, holders, distinct }) => {
    if (holders === null || distinct === null || distinct === 0) return { deployer, holders, distinct, heldByAll: null, gaps: [] };
    const counts = permissions.map((permission) => ({ permission, held: holders[permission]?.length ?? 0 }));
    const gaps = new Map<number, string[]>();
    for (const { permission, held } of counts) {
      if (held < distinct) gaps.set(held, [...(gaps.get(held) ?? []), permission]);
    }
    return {
      deployer,
      holders,
      distinct,
      heldByAll: counts.filter(({ held }) => held === distinct).length,
      gaps: [...gaps].sort(([a], [b]) => b - a).map(([held, names]) => ({ held, permissions: names })),
    };
  });
}

/** The entries whose addresses do not all hold the same rights. */
export const linesThatDiffer = (lines: readonly DelegationLine[]) => lines.filter((line) => line.gaps.length > 0);

/* ------------------------------------------------------------------ */
/* Fee scales                                                          */
/* ------------------------------------------------------------------ */

export interface ScaleLine {
  /** Null for the markets that write none. */
  scale: number | null;
  markets: number;
  share: number | null;
  /** The deployers that write it, in the registry's order; null when the answer cannot tell for one of them. */
  writers: string[] | null;
}

/**
 * The deployers that write a scale. The answer gives the lowest and highest scale of each deployer and how many of its
 * outcomes write 1.0, so a value between a deployer's two ends, other than 1.0, cannot be told: the list is then unknown
 * rather than short.
 */
function writersOf(fees: Hip4DeployersFees, scale: number): string[] | null {
  const writers: string[] = [];
  for (const { deployer, scale: summary } of fees.rows) {
    if (!summary || summary.min === null || summary.max === null) continue;
    if (summary.min === scale || summary.max === scale || (scale === 1 && summary.atOne > 0)) writers.push(deployer);
    else if (scale !== 1 && summary.min < scale && scale < summary.max) return null;
  }
  return writers;
}

/** One line per scale written on the open markets, the lowest first, then the markets that write none. */
export function scaleLines(fees: Hip4DeployersFees): ScaleLine[] {
  const total = fees.ladder.reduce((sum, rung) => sum + rung.markets, fees.notWritten.markets);
  const share = (markets: number) => (total > 0 ? markets / total : null);
  const lines: ScaleLine[] = fees.ladder.map((rung) => ({ scale: rung.scale, markets: rung.markets, share: share(rung.markets), writers: writersOf(fees, rung.scale) }));
  if (fees.notWritten.markets > 0) {
    lines.push({ scale: null, markets: fees.notWritten.markets, share: share(fees.notWritten.markets), writers: fees.rows.filter((row) => (row.scale?.absent ?? 0) > 0).map((row) => row.deployer) });
  }
  return lines;
}
