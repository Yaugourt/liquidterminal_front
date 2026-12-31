import type { CommissionClass, SetRow } from "@/services/validators";
import { uptimeFacts } from "../shared/charts-model";
import { classOf } from "./labels";

/* What the charts of the Validators tab compute from the rows of the register, in HYPE and in minutes. Checked by `scripts/charts/validators.check.mjs`. */

const median = (values: readonly number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

export interface CommissionLane {
  key: CommissionClass["key"];
  rows: readonly SetRow[];
  medianHype: number;
}

/** The active validators of each class of commission that has one, in the order of the classes, with the stake in the middle. */
export function commissionLanes(rows: readonly SetRow[], classes: readonly CommissionClass[]): CommissionLane[] {
  return classes.flatMap(({ key }) => {
    const own = rows.filter((row) => row.status === "active" && classOf(row.commission) === key);
    const middle = median(own.map((row) => row.hype));
    return middle === null ? [] : [{ key, rows: own, medianHype: middle }];
  });
}

/** What a validator must delegate to itself (Hyperliquid's documentation, locked one year). This answer does not give it. */
export const MINIMUM_OWN_HYPE = 10_000;

export interface OwnSummary {
  /** Active validators whose own stake is read, and those of them under the minimum. */
  active: number;
  activeUnder: number;
  outside: number;
  outsideUnder: number;
  /** Own stake not read: not a stake of zero. */
  notRead: number;
  largest: SetRow | null;
}

export function ownSummary(rows: readonly SetRow[]): OwnSummary {
  const read = rows.filter((row) => row.ownHype !== null);
  const active = read.filter((row) => row.status === "active");
  const outside = read.filter((row) => row.status !== "active");
  const under = (list: readonly SetRow[]) => list.filter((row) => (row.ownHype as number) < MINIMUM_OWN_HYPE).length;
  return {
    active: active.length,
    activeUnder: under(active),
    outside: outside.length,
    outsideUnder: under(outside),
    notRead: rows.length - read.length,
    largest: read.reduce<SetRow | null>((best, row) => (best === null || (row.ownHype as number) > (best.ownHype as number) ? row : best), null),
  };
}

const MINUTES_30_DAYS = 30 * 24 * 60;

export interface Away {
  row: SetRow;
  minutes: number;
}

/** The active validators under 100% uptime over 30 days, the longest away first, their uptime turned into minutes of those 30 days. */
export function awayRows(rows: readonly SetRow[]): { away: readonly Away[]; whole: number; read: number } {
  const facts = uptimeFacts(rows, "month");
  const away = facts.rows.filter((one) => one.uptime < 1).map(({ row, uptime }) => ({ row, minutes: (1 - uptime) * MINUTES_30_DAYS }));
  return { away, whole: facts.whole, read: facts.rows.length };
}

/** "3h 20m", "58m", "<1m": whole minutes. */
export function durationText(minutes: number): string {
  const whole = Math.round(minutes);
  if (whole === 0) return "<1m";
  return whole < 60 ? `${whole}m` : `${Math.floor(whole / 60)}h${whole % 60 ? ` ${whole % 60}m` : ""}`;
}
