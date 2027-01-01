import type { BuilderRow } from "@/services/builder-codes";
import { medianOf } from "./median";

/*
 * What the rows of a ranking say once two of their columns are divided: a rate, a size, an income per user. Pure
 * arithmetic on the rows the page already reads. A ratio with nothing under it is null, never 0.
 */

type Row = Pick<BuilderRow, "builderFees" | "volume" | "totalFees" | "fills" | "users">;

const over = (part: number, whole: number) => (whole > 0 ? part / whole : null);
/** In basis points of the volume: a basis point is $1 on an order of $10,000. */
const bpOf = (fees: number, volume: number) => (volume > 0 ? (fees / volume) * 10_000 : null);

export const appBp = (row: Row) => bpOf(row.builderFees, row.volume);
export const allBp = (row: Row) => bpOf(row.totalFees, row.volume);
/** The app's part of everything its users paid. Null when the fees paid are not above zero. */
export const appShare = (row: Row) => over(row.builderFees, row.totalFees);
export const feesPerUser = (row: Row) => over(row.builderFees, row.users);
export const volumePerFill = (row: Row) => over(row.volume, row.fills);

/** What users pay on each app: the app's fee and the rest, in basis points of the volume, the dearest app first. */
export interface CostRow<T extends Row> {
  row: T;
  app: number;
  /** The rest: Hyperliquid's fee, and the part of a HIP-3 or spot market's deployer. Below zero when it pays its users back more than it takes (rebates). */
  exchange: number;
  all: number;
  share: number | null;
}

export function costRows<T extends Row>(rows: readonly T[]): CostRow<T>[] {
  return rows
    .flatMap((row) => {
      const [app, all] = [appBp(row), allBp(row)];
      return app === null || all === null ? [] : [{ row, app, all, exchange: all - app, share: appShare(row) }];
    })
    .sort((a, b) => b.all - a.all);
}

/**
 * The end of a scale of bars when one value is far past the others: without it, one app at 60 bp leaves the others a
 * hairline. The bars past it are drawn full, and the panel counts them.
 */
export function heldScale(values: readonly number[]): { max: number; held: number } {
  const sorted = values.filter((value) => value > 0).sort((a, b) => b - a);
  // At most three values may be past the end, and only when the next one is far under them.
  const held = [3, 2, 1].find((count) => sorted.length > count + 2 && sorted[count - 1] > 2.5 * sorted[count]) ?? 0;
  return held > 0 ? { max: sorted[held] * 1.15, held } : { max: sorted[0] ?? 1, held: 0 };
}

/** The parts of a bar cut to the scale: a bar past its end is drawn full, its parts keeping their proportions. */
export const cutTo = (parts: readonly number[], max: number): number[] => {
  const total = parts.reduce((sum, part) => sum + Math.max(0, part), 0);
  return parts.map((part) => (total > max ? (Math.max(0, part) / total) * max : Math.max(0, part)));
};

/** An app under this many users says more about one of them than about the app. */
export const LEAST_USERS = 50;

/** The apps by what one user brings them, the most first. */
export function perUserRows<T extends Row>(rows: readonly T[]): Array<{ row: T; value: number }> {
  return rows
    .filter((row) => row.users >= LEAST_USERS)
    .map((row) => ({ row, value: row.builderFees / row.users }))
    .sort((a, b) => b.value - a.value);
}

export interface RateBin<T extends Row> {
  /** Its first basis point; the last bin holds everything from it on. */
  from: number;
  rows: T[];
}

/** The apps by what they charge, one basis point a bin, to the most a perpetual may be charged (10 bp); the rest in a last bin. */
export function rateBins<T extends Row>(rows: readonly T[], last = 10): { bins: RateBin<T>[]; median: number | null; read: number } {
  const bins: RateBin<T>[] = Array.from({ length: last + 1 }, (_, from) => ({ from, rows: [] }));
  const rates = rows.map(appBp);
  rows.forEach((row, index) => {
    const rate = rates[index];
    // A rate of exactly 10 bp is the most a perpetual may be charged: it is in the bin under it, not among the spot ones.
    if (rate !== null) bins[rate <= last ? Math.min(last - 1, Math.floor(rate + 1e-9)) : last].rows.push(row);
  });
  return { bins, median: medianOf(rates), read: rates.filter((rate) => rate !== null).length };
}

/** A line of the table of rates: what the apps of one bin carry together. */
export interface RateLine<T extends Row> {
  from: number;
  /** The last bin has no upper end. */
  open: boolean;
  count: number;
  /** Their part of the volume of all the rows read. A fill has one builder: volumes and fees add up. */
  volume: number | null;
  fees: number;
  /** The median of the fees per user of its apps with `LEAST_USERS` users or more. */
  perUser: number | null;
  /** The one that earns most. */
  first: T;
}

/** The bins that hold an app, as the lines of a table. */
export function rateLines<T extends Row>(bins: readonly RateBin<T>[]): RateLine<T>[] {
  const sum = (rows: readonly T[], key: "volume" | "builderFees") => rows.reduce((total, row) => total + row[key], 0);
  const all = bins.reduce((total, bin) => total + sum(bin.rows, "volume"), 0);
  return bins.flatMap((bin, index) =>
    bin.rows.length === 0
      ? []
      : [
          {
            from: bin.from,
            open: index === bins.length - 1,
            count: bin.rows.length,
            volume: over(sum(bin.rows, "volume"), all),
            fees: sum(bin.rows, "builderFees"),
            perUser: medianOf(bin.rows.filter((row) => row.users >= LEAST_USERS).map(feesPerUser)),
            first: bin.rows.reduce((best, row) => (row.builderFees > best.builderFees ? row : best)),
          },
        ]
  );
}

export interface SizeLane<T extends Row> {
  id: string;
  label: string;
  rows: Array<{ row: T; size: number }>;
  median: number | null;
}

/** The size of the average fill of each app, the apps in three groups by volume: do the largest ones trade bigger? */
export function sizeLanes<T extends Row>(rows: readonly T[]): SizeLane<T>[] {
  const sized = [...rows]
    .sort((a, b) => b.volume - a.volume)
    .flatMap((row) => {
      const size = volumePerFill(row);
      return size === null || size <= 0 ? [] : [{ row, size }];
    });
  return [
    { id: "top", label: "Largest 10", from: 0, to: 10 },
    { id: "next", label: "11 to 30", from: 10, to: 30 },
    { id: "rest", label: "31 and past", from: 30, to: sized.length },
  ]
    .map(({ id, label, from, to }) => {
      const part = sized.slice(from, to);
      return { id, label, rows: part, median: medianOf(part.map((entry) => entry.size)) };
    })
    .filter((lane) => lane.rows.length > 0);
}
