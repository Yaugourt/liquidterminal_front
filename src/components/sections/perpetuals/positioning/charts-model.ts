import type { PositioningMember, PositioningPickedBy, PositioningSeries } from "@/services/perps";

/**
 * What the two added charts of the Positioning tab draw: the size of the cohort's book hour by hour, and the lean of
 * each of its wallets now. Pure: no HTTP layer, so `scripts/charts/perpetuals-positioning.check.mjs` runs it on the
 * recorded answers. Both describe the group of wallets, never how it did.
 */

/** Fewer hours or wallets than this are not a picture. */
export const MIN_BOOK_HOURS = 5;
export const MIN_LEAN_WALLETS = 5;

/** One hour of the book; both sides null for an hour with no row. */
export interface BookHour {
  time: number;
  longUsd: number | null;
  shortUsd: number | null;
  wallets: number | null;
}

export interface BookSeries {
  hours: BookHour[];
  present: number;
  /** The first and last hour with a row, and what each side gained or lost between them. */
  first: (BookHour & { longUsd: number; shortUsd: number }) | null;
  last: (BookHour & { longUsd: number; shortUsd: number }) | null;
  longChangeUsd: number | null;
  shortChangeUsd: number | null;
}

export function bookSeries(series: PositioningSeries): BookSeries {
  const hours: BookHour[] = series.times.map((time, index) => {
    const long = series.longNotional[index] ?? null;
    const short = series.shortNotional[index] ?? null;
    const known = long !== null && short !== null;
    return { time, longUsd: known ? long : null, shortUsd: known ? short : null, wallets: series.cohortSize[index] ?? series.tradersScanned[index] ?? null };
  });
  const stored = hours.filter((hour): hour is BookHour & { longUsd: number; shortUsd: number } => hour.longUsd !== null && hour.shortUsd !== null);
  const first = stored[0] ?? null;
  const last = stored[stored.length - 1] ?? null;
  return { hours, present: stored.length, first, last, longChangeUsd: first && last ? last.longUsd - first.longUsd : null, shortChangeUsd: first && last ? last.shortUsd - first.shortUsd : null };
}

/** One wallet as a dot: the long part of what it holds. */
export interface LeanDot {
  address: string;
  /** Long over long plus short, 0 to 1. */
  share: number;
  longUsd: number;
  shortUsd: number;
  grossUsd: number;
  positions: number;
}

export interface LeanGroup {
  id: PositioningPickedBy;
  dots: LeanDot[];
  /** The share of the middle wallet: one wallet, one voice. */
  median: number;
}

export interface MemberLean {
  groups: LeanGroup[];
  wallets: number;
  /** Wallets holding nothing: they lean nowhere, so they are not drawn. */
  empty: number;
  median: number;
  /** Wallets with more long than short. */
  moreLong: number;
  largestGrossUsd: number;
}

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const GROUPS: readonly PositioningPickedBy[] = ["volume", "result", "both"];

/** The wallets of the cohort by the list that put them in, each at its long share. Null with no wallet holding anything. */
export function memberLean(members: readonly PositioningMember[]): MemberLean | null {
  const held = members.filter((member) => member.longNotional + member.shortNotional > 0);
  if (held.length === 0) return null;
  const dot = (member: PositioningMember): LeanDot => {
    const gross = member.longNotional + member.shortNotional;
    return { address: member.address, share: member.longNotional / gross, longUsd: member.longNotional, shortUsd: member.shortNotional, grossUsd: gross, positions: member.positions };
  };
  const dots = held.map(dot);
  const groups = GROUPS.flatMap((id) => {
    const of = held.filter((member) => member.pickedBy === id).map(dot);
    return of.length === 0 ? [] : [{ id, dots: of, median: median(of.map((entry) => entry.share)) }];
  });
  return {
    groups,
    wallets: dots.length,
    empty: members.length - dots.length,
    median: median(dots.map((entry) => entry.share)),
    moreLong: dots.filter((entry) => entry.share > 0.5).length,
    largestGrossUsd: Math.max(...dots.map((entry) => entry.grossUsd)),
  };
}

/** The radius of a wallet's dot: its area follows the value of its positions. */
export const leanRadius = (grossUsd: number, largestUsd: number) => Math.max(2.5, 8 * Math.sqrt(grossUsd / largestUsd));
