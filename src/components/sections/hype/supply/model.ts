import type { SupplyCohorts, SupplyConcentration, SupplyGlance, SupplyLaunch, SupplyStaking, SupplyValues, SupplyWalk } from "@/services/hype";
import { plural, shareText } from "../shared/format";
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
/** "100K and over" for the first class, "10K to 100K" for those between, "under 100" for the last one, which starts at nothing. */
export function cohortRange(cohorts: SupplyCohorts["cohorts"], index: number): string {
  const short = (n: number) => (n >= 1000 ? `${n / 1000}K` : String(n));
  const row = cohorts[index];
  const end = index > 0 ? cohorts[index - 1].minHype : null;
  if (row.minHype <= 0) return end === null ? "any amount" : `under ${short(end)}`;
  return end === null ? `${short(row.minHype)} and over` : `${short(row.minHype)} to ${short(end)}`;
}
/** The panels that are a chart in one view and a table in the other: the question the chart answers, and the name of the table. */
export const TITLE = {
  walk: { chart: "What keeps HYPE out of circulation?", table: "From maximum to circulating" },
  cohorts: { chart: "Do a few addresses hold most of it?", table: "Holders by size" },
  launch: { chart: "What do the launch wallets hold now?", table: "Launch wallets, then and now" },
  topHolders: { chart: "Do the largest holders stake?", table: "Largest holders" },
} as const;
export const ROLE = { hyperEvmSystemAddress: "HyperEVM system address", assistanceFund: "Assistance Fund" } as const;

/* ---- where the circulating HYPE sits ---- */

export interface CirculatingPart {
  id: "staked" | "hyperEvm" | "rest";
  hype: number;
  share: number;
}
/** The circulating supply in three: staked by addresses that circulate, on HyperEVM, and the rest on HyperCore. Null when one of the readings is missing. */
export function circulatingParts(glance: SupplyGlance | null | undefined, staking: SupplyStaking | null | undefined): CirculatingPart[] | null {
  if (!glance?.systemAddress || !staking?.nonCirculatingAddressDelegated || !staking.assistanceFundDelegated) return null;
  const whole = glance.circulatingHype;
  const staked = staking.stakedHype - staking.nonCirculatingAddressDelegated.hype - staking.assistanceFundDelegated.hype;
  const hyperEvm = glance.systemAddress.hype;
  const rest = whole - staked - hyperEvm;
  if (staked < 0 || rest < 0) return null;
  return (
    [
      ["staked", staked],
      ["hyperEvm", hyperEvm],
      ["rest", rest],
    ] as const
  ).map(([id, hype]) => ({ id, hype, share: hype / whole }));
}

/* ---- the launch wallets ---- */

export type LaunchState = keyof SupplyLaunch["totals"]["states"];
/** What is left of a launch balance. The two that kept less come first. */
export const LAUNCH_STATE: ReadonlyArray<{ id: LaunchState; label: string; short: string; ink: InkId }> = [
  { id: "none", label: "Under 1% left", short: "Under 1%", ink: "dim" },
  { id: "part", label: "A part left", short: "A part", ink: "violet" },
  { id: "same", label: "About the same", short: "Same", ink: "blue" },
  { id: "more", label: "More than at launch", short: "More", ink: "white" },
];
/** "10K to 100K", "1M and over", "under 100": a class of launch balances, the largest first. */
export function launchRange(classes: SupplyLaunch["classes"], index: number): string {
  const short = (n: number) => (n >= 1e6 ? `${n / 1e6}M` : n >= 1000 ? `${n / 1000}K` : String(n));
  const { minHype } = classes[index];
  if (index === 0) return `${short(minHype)} and over`;
  const above = short(classes[index - 1].minHype);
  return minHype > 0 ? `${short(minHype)} to ${above}` : `under ${above}`;
}
export type LaunchRow = SupplyLaunch["classes"][number] & { range: string };
export const launchRows = (data: SupplyLaunch): LaunchRow[] => data.classes.map((row, i) => ({ ...row, range: launchRange(data.classes, i) })).filter((row) => row.wallets > 0);
/** Wallets that hold 90 % of their launch balance or more: the classes `same` (90 % to 110 %) and `more`. */
export const keptWallets = (states: SupplyLaunch["totals"]["states"]) => states.same.wallets + states.more.wallets;

/** What the largest `rank` addresses hold together, or null when the curve has no such rank. */
export const shareAtRank = (curve: SupplyConcentration["all"], rank: number) => curve.points.find((point) => point.rank === rank)?.share ?? null;
/** The curve without the three special addresses ends before the last rank of the other one: the list read is cut at a number of rows. */
export const BEYOND_LIST = "The list read stops before this rank";
/** One rank of the chart in words, for a screen reader. */
export function concentrationText(data: SupplyConcentration, rank: number): string {
  const [all, others] = [shareText(shareAtRank(data.all, rank)), shareText(shareAtRank(data.others, rank))];
  const without = others ? `${others} without the three left out` : `without the three left out, ${BEYOND_LIST.toLowerCase()}`;
  return `The largest ${plural(rank, "address", "addresses")}: ${all} of the HYPE held, ${without}`;
}
/** The folded line of the panel on a phone: the same figure as the one it leads with, the three special addresses left out. */
export const concentrationSummary = (data: SupplyConcentration) => `${shareText(shareAtRank(data.others, 10))} at the 10 largest, three left out`;
