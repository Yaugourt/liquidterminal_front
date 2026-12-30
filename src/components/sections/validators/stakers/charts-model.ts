import type { BackingRow, StakerRow } from "@/services/validators";
import { validatorsPerAddress } from "../shared/charts-model";

/*
 * What the Stakers tab computes from its answer beyond `shared/charts-model.ts`, all in HYPE and in fractions. Pure
 * arithmetic, checked by `scripts/charts/validators-people.check.mjs`. Every figure here covers the addresses listed.
 */

export interface SpreadSlot {
  /** Validators an address delegates to; the last slot holds `validators` and more. */
  validators: number;
  addresses: number;
  hype: number;
  /** Of the HYPE delegated by the addresses listed. */
  shareOfHype: number;
}
export interface Spread {
  slots: SpreadSlot[];
  /** Addresses listed that delegate, and those with nothing delegated (they are in no slot). */
  delegating: number;
  none: number;
}

/** How the addresses listed are spread over 1, 2, 3... validators, by their number and by the HYPE they delegate. */
export function spread(rows: readonly StakerRow[], most = 8): Spread | null {
  const counts = validatorsPerAddress(rows, most);
  const hype = counts.map(() => 0);
  for (const row of rows) if (row.validators > 0) hype[Math.min(most, row.validators) - 1] += row.hype;
  const total = hype.reduce((sum, value) => sum + value, 0);
  const delegating = counts.reduce((sum, value) => sum + value, 0);
  if (delegating === 0 || total <= 0) return null;
  return { slots: counts.map((addresses, index) => ({ validators: index + 1, addresses, hype: hype[index], shareOfHype: hype[index] / total })), delegating, none: rows.length - delegating };
}

export interface BackingLane {
  id: string;
  /** How many of the addresses listed delegate to each validator of the lane. */
  label: string;
  rows: readonly (BackingRow & { shareOfItsStake: number })[];
  /** The middle share of their stake among the validators of the lane. */
  median: number;
}

const LANES = [
  { id: "few", label: "1 to 5", most: 5 },
  { id: "some", label: "6 to 10", most: 10 },
  { id: "more", label: "11 to 20", most: 20 },
  { id: "many", label: "Over 20", most: Infinity },
] as const;

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/** The active validators by how many of the listed addresses back them, to set against the part of their stake those hold. A validator none backs has its own lane; an empty lane is left out. */
export function backingLanes(rows: readonly BackingRow[]): BackingLane[] {
  const read = rows.filter((row): row is BackingRow & { shareOfItsStake: number } => row.shareOfItsStake !== null);
  const lanes = [
    { id: "none", label: "None", held: read.filter((row) => row.addresses === 0) },
    ...LANES.map((lane, index) => ({ id: lane.id, label: lane.label, held: read.filter((row) => row.addresses > (index === 0 ? 0 : LANES[index - 1].most) && row.addresses <= lane.most) })),
  ];
  return lanes.filter((lane) => lane.held.length > 0).map((lane) => ({ id: lane.id, label: lane.label, rows: lane.held, median: median(lane.held.map((row) => row.shareOfItsStake)) }));
}

export interface SizeLane {
  id: string;
  label: string;
  rows: readonly StakerRow[];
  medianHype: number;
}

const SIZE_LANES = [
  { id: "one", label: "1", least: 1 },
  { id: "few", label: "2 to 5", least: 2 },
  { id: "many", label: "6 or more", least: 6 },
] as const;

/** The addresses listed that delegate, by the number of validators they use, to set against what each delegates. An empty lane is left out. */
export function sizeLanes(rows: readonly StakerRow[]): SizeLane[] {
  return SIZE_LANES.map(({ id, label, least }, index) => {
    const under = SIZE_LANES[index + 1]?.least ?? Infinity;
    const held = rows.filter((row) => row.hype > 0 && row.validators >= least && row.validators < under);
    return { id, label, rows: held, medianHype: held.length > 0 ? median(held.map((row) => row.hype)) : 0 };
  }).filter((lane) => lane.rows.length > 0);
}
