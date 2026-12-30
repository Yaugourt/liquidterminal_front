import { formatPct } from "@/lib/formatters/numberFormatting";
import type { VaultFlows, VaultGains, VaultResult, VaultResults, VaultWindow } from "@/services/vaults";
import type { FieldAxis } from "../shared/DotField";
import { usdAxis } from "../shared/format";
import { FEW, middle, reachOf } from "../shared/spread";

/*
 * The pure model of the two drawings with one dot per vault read: the return of 30 days against the deepest fall on the
 * way, and against the money of depositors. No React here: the contract check runs it on the recorded answers.
 */

/** A gain or a flow under this is none: the rounding of the source, not a movement. */
const MOVEMENT_USD = 0.5;
/** A fall this deep is a hard one, for the count in the figures. */
export const HARD_FALL = 0.2;

export type Returned = VaultResult & { return: number };
export type Fallen = Returned & { deepestFall: number };

/** Gained more than it fell on the way. */
export const paidOff = (row: Fallen) => row.return > -row.deepestFall;

export interface RiskRead {
  rows: Fallen[];
  /** Vaults with no return over the window: not drawn. */
  noReturn: number;
  /** Vaults whose fall is not in their reading yet: not drawn. */
  noFall: number;
  paid: number;
  medianFall: number;
  hard: number;
  /** Of the vaults that fell hard, the ones that still ended higher. */
  hardAndUp: number;
  returnReach: number;
  fallReach: number;
  outside: number;
}

/** The return of each vault read against its deepest fall of the same 30 days. Null when too few can be drawn. */
export function riskOf(results: VaultResults): RiskRead | null {
  const returned = results.rows.filter((row): row is Returned => row.return !== null);
  const rows = returned.filter((row): row is Fallen => row.deepestFall !== null);
  if (rows.length < FEW) return null;
  const hard = rows.filter((row) => row.deepestFall <= -HARD_FALL);
  const returnReach = reachOf(rows.map((row) => row.return));
  const fallReach = reachOf(rows.map((row) => row.deepestFall));
  return {
    rows,
    noReturn: results.rows.length - returned.length,
    noFall: returned.length - rows.length,
    paid: rows.filter(paidOff).length,
    medianFall: middle(rows.map((row) => row.deepestFall)),
    hard: hard.length,
    hardAndUp: hard.filter((row) => row.return > 0).length,
    returnReach,
    fallReach,
    outside: rows.filter((row) => Math.abs(row.return) > returnReach || -row.deepestFall > fallReach).length,
  };
}

export interface FlowRead {
  /** Every vault read, for the counts and the sums. */
  all: number;
  /** The vaults drawn: the ones with a return. */
  rows: Returned[];
  noReturn: number;
  gained: number;
  gainedIn: number;
  gainedOut: number;
  lost: number;
  lostIn: number;
  lostOut: number;
  /** Vaults whose money moved: with the result (gained and in, lost and out), or against it. */
  moved: number;
  withResult: number;
  returnReach: number;
  outside: number;
}

/** Money and result on the same side: in after a gain, out after a loss. A vault without a flow is on no side. */
export const sideOf = (row: VaultResult): "with" | "against" | "none" =>
  Math.abs(row.gainUsd) < MOVEMENT_USD || Math.abs(row.netFlowUsd) < MOVEMENT_USD ? "none" : row.gainUsd > 0 === row.netFlowUsd > 0 ? "with" : "against";

/** What each vault read made over 30 days, and whether money came in or left. The counts go by the gain in dollars, so a vault without a return is in them. */
export function flowOf(results: VaultResults): FlowRead | null {
  const rows = results.rows.filter((row): row is Returned => row.return !== null);
  if (rows.length < FEW) return null;
  const gained = results.rows.filter((row) => row.gainUsd >= MOVEMENT_USD);
  const lost = results.rows.filter((row) => row.gainUsd <= -MOVEMENT_USD);
  const into = (list: readonly VaultResult[]) => list.filter((row) => row.netFlowUsd >= MOVEMENT_USD).length;
  const out = (list: readonly VaultResult[]) => list.filter((row) => row.netFlowUsd <= -MOVEMENT_USD).length;
  const returnReach = reachOf(rows.map((row) => row.return));
  return {
    all: results.rows.length,
    rows,
    noReturn: results.rows.length - rows.length,
    gained: gained.length,
    gainedIn: into(gained),
    gainedOut: out(gained),
    lost: lost.length,
    lostIn: into(lost),
    lostOut: out(lost),
    moved: results.rows.filter((row) => sideOf(row) !== "none").length,
    withResult: results.rows.filter((row) => sideOf(row) === "with").length,
    returnReach,
    outside: rows.filter((row) => Math.abs(row.return) > returnReach).length,
  };
}

/* ---- the window a ranking opens on ---- */

/** The window asked when it has a row, else the longest one that has any. Null when none has: there is nothing to rank. */
const openingWindow = (rowsIn: (window: VaultWindow) => number, asked: VaultWindow): VaultWindow | null => ([asked, "month", "week", "day"] as const).find((window) => rowsIn(window) > 0) ?? null;
export const flowWindow = ({ windows }: VaultFlows) => openingWindow((window) => windows[window].largestIn.length + windows[window].largestOut.length, "week");
export const gainWindow = ({ windows }: VaultGains) => openingWindow((window) => windows[window].largestGains.length + windows[window].largestLosses.length, "month");

/* ---- axes ---- */

/** A mark of an axis in whole percents, with a decimal when half the scale needs one. */
const percent = (value: number) => (Math.abs(value) < 1e-9 ? "0%" : formatPct(value, { decimals: Number.isInteger(Number((value * 100).toFixed(6))) ? 0 : 1, signed: true, fallback: "" }));

export const returnAxis = (reach: number): FieldAxis => ({ from: -reach, to: reach, ticks: [-reach, -reach / 2, 0, reach / 2, reach], format: percent, name: "Return" });
/** The value of a vault, a mark ten times the one before: from the smallest read to the largest. */
export function valueAxis(values: readonly number[]): FieldAxis {
  const [least, most] = [Math.min(...values), Math.max(...values)];
  const ticks = [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9].filter((mark) => mark >= least * 0.9 && mark <= most * 1.1);
  return { from: least * 0.9, to: most * 1.15, ticks, format: (usd) => usdAxis([usd])(usd), name: "Value, log scale", bend: Math.log10 };
}
/** From no fall at the left to the deepest one at the right. */
export const fallAxis = (reach: number): FieldAxis => ({ from: 0, to: -reach, ticks: [0, -reach / 2, -reach], format: percent, name: "Deepest fall on the way" });

/** Dollars on both sides of zero, a mark ten times the one before: a flow of $5K and one of $4M are both readable. */
const KNEE_USD = 1_000;
const bend = (usd: number) => Math.sign(usd) * Math.log10(1 + Math.abs(usd) / KNEE_USD);
export function flowAxis(rows: readonly VaultResult[]): FieldAxis {
  const most = Math.max(10 * KNEE_USD, ...rows.map((row) => Math.abs(row.netFlowUsd)));
  const marks = [1e4, 1e5, 1e6, 1e7, 1e8, 1e9].filter((mark) => mark <= most * 1.2);
  const ticks = [...marks.map((mark) => -mark).reverse(), 0, ...marks];
  // One unit a mark: `$10K` and `$1M`, not `$0.01M`.
  return { from: -most * 1.25, to: most * 1.25, ticks, format: (usd) => usdAxis([usd])(usd), name: "Net flow, log scale", bend };
}
