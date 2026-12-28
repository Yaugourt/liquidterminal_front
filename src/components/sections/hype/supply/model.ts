import type { SupplyCohorts, SupplyValues, SupplyWalk } from "@/services/hype";
import type { InkId } from "../shared/ink";

export type WalkRow = SupplyWalk["rows"][number];
/** Each step of the walk. HYPE at the zero and dead addresses is named by its address: whether it is lost is not ours to say. */
export const STEP: Record<WalkRow["key"], { label: string; ink: InkId }> = {
  max: { label: "Maximum supply", ink: "grey" },
  removedFromMaxSupply: { label: "Removed from max supply", ink: "amber" },
  total: { label: "Total supply", ink: "grey" },
  emissionsReserve: { label: "Emissions reserve", ink: "dim" },
  nonCirculatingAddress: { label: "Non-circulating address", ink: "grey" },
  heldByAssistanceFund: { label: "Held by the Assistance Fund", ink: "violet" },
  zeroAddress: { label: "At the zero address", ink: "white" },
  deadAddress: { label: "At the dead address", ink: "white" },
  otherNonCirculating: { label: "Other non-circulating", ink: "grey" },
  circulating: { label: "Circulating supply", ink: "blue" },
};

export interface WalkStep extends WalkRow {
  /** What is left after this step, in HYPE. */
  left: number;
  /** Where its bar starts and ends, as fractions of the maximum. */
  from: number;
  to: number;
}
/** The walk with what is left after each step. A sum line restarts from its own figure: Hyperliquid's, not ours. */
export function walkSteps(walk: SupplyWalk): WalkStep[] {
  const max = walk.rows[0]?.hype || 1;
  let left = max;
  return walk.rows.map((row) => {
    const before = left;
    left = row.sign === "minus" ? before - row.hype : row.hype;
    return { ...row, left, from: row.sign === "minus" ? left / max : 0, to: row.sign === "minus" ? before / max : left / max };
  });
}

export const VALUE: Record<SupplyValues["rows"][number]["key"], { label: string; sub?: string; ink: InkId }> = {
  max: { label: "Maximum supply", sub: "Fully diluted value", ink: "grey" },
  total: { label: "Total supply", ink: "grey" },
  circulating: { label: "Circulating supply", sub: "Market cap", ink: "blue" },
  staked: { label: "Staked", ink: "indigo" },
  heldByAssistanceFund: { label: "Held by the Assistance Fund", ink: "violet" },
  emissionsReserve: { label: "Emissions reserve", ink: "dim" },
};

export const COHORT: Record<SupplyCohorts["cohorts"][number]["key"], string> = { whale: "Whale", shark: "Shark", dolphin: "Dolphin", fish: "Fish", shrimp: "Shrimp" };
/** "100K and over", or "under 100" for the last class, which starts at nothing. */
export function cohortRange(cohorts: SupplyCohorts["cohorts"], index: number): string {
  const short = (n: number) => (n >= 1000 ? `${n / 1000}K` : String(n));
  const row = cohorts[index];
  return row.minHype > 0 ? `${short(row.minHype)} and over` : index > 0 ? `under ${short(cohorts[index - 1].minHype)}` : "any amount";
}
export const ROLE = { hyperEvmSystemAddress: "HyperEVM system address", assistanceFund: "Assistance Fund" } as const;
