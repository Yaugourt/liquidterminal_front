import type { UserCohorts } from "@/services/vaults";
import type { InkId } from "../shared/ink";

/** The pure figures of the vaults by opening quarter: what the panel and the Report count, with no React in it. */

export type CohortRow = UserCohorts["quarters"][number];

/** What a vault opened then is today, in the order a bar stacks it from its base. */
export const COHORT_PARTS = [
  { key: "openLarge", ink: "blue" },
  { key: "openSmall", ink: "indigo" },
  { key: "closed", ink: "dim" },
] as const satisfies readonly { key: keyof CohortRow; ink: InkId }[];

/** Under this many vaults a quarter's shares move by whole points with one vault: its bar is drawn lighter. */
export const FEW_VAULTS = 30;

export const openedIn = (row: CohortRow) => row.closed + row.openSmall + row.openLarge;

/** The three parts of all the quarters together, and the vaults opened. */
export function cohortTotals(rows: readonly CohortRow[]) {
  const sum = (key: "closed" | "openSmall" | "openLarge") => rows.reduce((total, row) => total + row[key], 0);
  const [closed, openSmall, openLarge] = [sum("closed"), sum("openSmall"), sum("openLarge")];
  return { closed, openSmall, openLarge, opened: closed + openSmall + openLarge };
}

export const shareOf = (part: number, whole: number): number | null => (whole > 0 ? part / whole : null);

/** "Q4 2024". */
export function quarterText(from: number): string {
  const date = new Date(from);
  return `Q${Math.floor(date.getUTCMonth() / 3) + 1} ${date.getUTCFullYear()}`;
}
