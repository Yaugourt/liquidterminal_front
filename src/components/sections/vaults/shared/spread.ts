/*
 * What a group of vaults made over 30 days, one by one: for the drawings with a dot per vault. Pure: the contract check runs it
 * on the recorded answers.
 */

/** Fewer dots than this is no picture. */
export const FEW = 5;
/** Dots that may be held at the edge of an axis, so that one vault that lost everything does not crush the others. */
const MOST_OUTSIDE = 3;
const REACHES = [0.05, 0.1, 0.2, 0.4, 0.6, 0.8, 1];
/** A median of fewer vaults than this says nothing of a group. */
const FEW_IN_GROUP = 3;

/** The smallest round scale, both sides of zero, that leaves three values out at most. */
export const reachOf = (values: readonly number[]) => REACHES.find((reach) => values.filter((value) => Math.abs(value) > reach + 1e-9).length <= MOST_OUTSIDE) ?? 1;

export function middle(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

export type WithReturn<T> = T & { return: number };
export interface Spread<T> {
  rows: WithReturn<T>[];
  /** Vaults without a return over the window: not drawn. */
  noReturn: number;
  up: number;
  down: number;
  median: number;
  reach: number;
  outside: number;
}

/** The returns of a group of vaults. Null when too few can be drawn. */
export function spreadOf<T extends { return: number | null }>(all: readonly T[]): Spread<T> | null {
  const rows = all.filter((row): row is WithReturn<T> => row.return !== null);
  if (rows.length < FEW) return null;
  const returns = rows.map((row) => row.return);
  const reach = reachOf(returns);
  return {
    rows,
    noReturn: all.length - rows.length,
    up: returns.filter((value) => value > 0).length,
    down: returns.filter((value) => value < 0).length,
    median: middle(returns),
    reach,
    outside: returns.filter((value) => Math.abs(value) > reach + 1e-9).length,
  };
}

export interface Side {
  vaults: number;
  /** Null under three vaults. */
  median: number | null;
}

/** The median return of the vaults on each side of a question ("worth $1M or more?"). */
export function sidesOf<T extends { return: number }>(rows: readonly T[], isFirst: (row: T) => boolean): { first: Side; other: Side } {
  const side = (list: readonly T[]): Side => ({ vaults: list.length, median: list.length < FEW_IN_GROUP ? null : middle(list.map((row) => row.return)) });
  return { first: side(rows.filter(isFirst)), other: side(rows.filter((row) => !isFirst(row))) };
}
