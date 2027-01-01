import type { HlpComposition, HlpPart, LedgerWindow, ValueHistory } from "@/services/vaults";
import { DAY_MS } from "../shared/format";
import { middle } from "../shared/spread";

/* What the drawings of the HLP page are made of, from the answer the page already holds. Pure: the contract check runs it. */

export interface Falls {
  /** `[time, distance of the gain from its highest point so far]`, zero or under. */
  curve: [number, number][];
  worst: { usd: number; at: number; peakAt: number };
  nowUsd: number;
  /** The longest time between two points: a fall inside it is not seen. */
  gapDays: number;
}
/** How far the cumulative gain fell from its best. Null under two points. */
export function fallsOf(history: ValueHistory): Falls | null {
  const points = history.series.allTime;
  if (points.length < 2) return null;
  let peak = points[0];
  let worst = { usd: 0, at: points[0][0], peakAt: points[0][0] };
  const curve = points.map((point): [number, number] => {
    if (point[2] > peak[2]) peak = point;
    const usd = point[2] - peak[2];
    if (usd < worst.usd) worst = { usd, at: point[0], peakAt: peak[0] };
    return [point[0], usd];
  });
  return { curve, worst, nowUsd: curve[curve.length - 1][1], gapDays: Math.max(...points.slice(1).map((point, i) => point[0] - points[i][0])) / DAY_MS };
}

export interface PartGains {
  /** The parts whose 30 days are read, the best first, then those that are not. */
  rows: HlpPart[];
  /** Their sum; null while a part is missing, so that it is never read as the gain of HLP. */
  sumUsd: number | null;
  up: number;
  /** Of how many parts: the ones read. */
  read: number;
}
/** What each part of HLP made over 30 days. Null when no part is read. Never since creation: over that time the parts do not add up to HLP. */
export function partGains({ rows }: HlpComposition): PartGains | null {
  const read = rows.filter((row) => row.gain30dUsd !== null);
  if (read.length === 0) return null;
  const missing = rows.filter((row) => row.gain30dUsd === null);
  return {
    rows: [...read.sort((a, b) => (b.gain30dUsd ?? 0) - (a.gain30dUsd ?? 0)), ...missing],
    sumUsd: missing.length > 0 ? null : read.reduce((sum, row) => sum + (row.gain30dUsd ?? 0), 0),
    up: read.filter((row) => (row.gain30dUsd ?? 0) > 0).length,
    read: read.length,
  };
}

/** Why the gains since creation do not add up to HLP. Null when its own account has one of its own. */
export function ownGainNote({ rows }: HlpComposition): string | null {
  const own = rows.find((row) => row.kind === "own");
  if (!own?.gainReason) return null;
  return own.gain30dUsd === null ? "The gains of the parts do not add up to HLP: the one of its own account is not read" : "Since creation the parts do not add up to HLP: its own account has a gain over 30 days only";
}

export interface Leavers {
  days: { at: number; count: number; averageUsd: number | null }[];
  count: number;
  averageUsd: number;
  /** The withdrawals of the middle day, and the day with most of them. */
  medianCount: number;
  busiest: { at: number; count: number; averageUsd: number };
}
/** The withdrawals of a window by day: how many, and how large on average. Null when there was none, or by the hour. */
export function leaversOf(window: LedgerWindow | null): Leavers | null {
  if (!window || window.step !== "day" || window.withdrawals === 0) return null;
  const days = window.buckets.map((bucket) => ({ at: bucket.at, count: bucket.withdrawals, averageUsd: bucket.withdrawals > 0 ? bucket.withdrawnUsd / bucket.withdrawals : null }));
  const busiest = days.reduce((best, day) => (day.count > best.count ? day : best));
  return { days, count: window.withdrawals, averageUsd: window.withdrawnUsd / window.withdrawals, medianCount: middle(days.map((day) => day.count)), busiest: { ...busiest, averageUsd: busiest.averageUsd ?? 0 } };
}
