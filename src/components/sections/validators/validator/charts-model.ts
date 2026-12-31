import type { Delegators, FlowBucket, OwnStake, SetRow, ValidatorEvents } from "@/services/validators";
import { stakeOrigin, type StakePart } from "../shared/charts-model";

/*
 * What the page of one validator computes from its answer and from the register of the Set tab, all in HYPE and in
 * fractions. Pure arithmetic, checked by `scripts/charts/validators-people.check.mjs`.
 */

/* ------------------------------------------------------------------ Who is behind its stake */

export interface OriginPart extends Omit<StakePart, "kind"> {
  kind: StakePart["kind"] | "own";
  /** For one address: the part of all it delegates that it puts here. Null when not read. */
  shareOfTheirs: number | null;
}

/**
 * The stake of a validator in parts that add up to all of it: what its own address delegates to itself, the other
 * addresses read (the largest first), and the rest, which is not read. `address` is the validator's: it may be among the
 * largest stakers, and is then counted once, as its own. Null when the stake cannot be split.
 */
export function origin(delegators: Delegators, own: OwnStake | null, stake: number, address: string): OriginPart[] | null {
  const self = delegators.rows.find((row) => row.address === address) ?? null;
  const rows = delegators.rows.filter((row) => row.address !== address);
  const ownHype = own?.hype ?? self?.hype ?? 0;
  const known = rows.reduce((sum, row) => sum + row.hype, 0);
  const parts = stakeOrigin({ ...delegators, rows, hype: known + ownHype }, stake);
  if (parts === null) return null;
  const theirs = new Map(delegators.rows.map((row) => [row.address, row.shareOfTheirs]));
  const first: OriginPart[] = ownHype > 0 ? [{ id: "own", address, kind: "own", hype: ownHype, share: ownHype / stake, addresses: 1, shareOfTheirs: self?.shareOfTheirs ?? null }] : [];
  return [...first, ...parts.map((part) => ({ ...part, shareOfTheirs: part.address ? (theirs.get(part.address) ?? null) : null }))];
}

/** True when the drawing says something: at least one part of the stake is from an address read. */
export const isSplit = (parts: readonly OriginPart[] | null): parts is readonly OriginPart[] => parts !== null && parts.some((part) => part.kind !== "notRead");

/* ------------------------------------------------------------------ Where it stands */

export interface Neighbour {
  row: SetRow;
  /** Its stake less the one of the validator of the page. */
  gap: number;
  self: boolean;
  lastActive: boolean;
}

/** The validators ranked around one, `each` on a side, with the last of the active group when it is not among them. Null when the register does not list it. */
export function neighbours(rows: readonly SetRow[], address: string, lastActiveRank: number | null, each = 2): Neighbour[] | null {
  const self = rows.find((row) => row.validator.address === address);
  if (!self) return null;
  return [...rows]
    .sort((a, b) => a.rank - b.rank)
    .filter((row) => Math.abs(row.rank - self.rank) <= each || row.rank === lastActiveRank)
    .map((row) => ({ row, gap: row.hype - self.hype, self: row.validator.address === address, lastActive: row.rank === lastActiveRank }));
}

/* ------------------------------------------------------------------ Against the active group */

export interface Measure {
  id: "commission" | "rate" | "uptime";
  /** Of the validator of the page; null when it has none. */
  own: number | null;
  median: number;
  lowest: number;
  highest: number;
  /** One per active validator that has the measure. */
  group: readonly { row: SetRow; value: number }[];
}

export const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

const READ: Record<Measure["id"], (row: SetRow) => number | null> = {
  commission: (row) => row.commission,
  rate: (row) => row.rates?.day ?? null,
  uptime: (row) => row.uptime?.month ?? null,
};

/** The commission, the net reward rate over 24 hours and the uptime over 30 days of one validator beside those of the active group. A measure no active validator has is left out. */
export function againstGroup(rows: readonly SetRow[], address: string): Measure[] {
  const self = rows.find((row) => row.validator.address === address);
  return (["commission", "rate", "uptime"] as const).flatMap((id) => {
    const group = rows.flatMap((row) => {
      const value = row.status === "active" ? READ[id](row) : null;
      return value === null ? [] : [{ row, value }];
    });
    if (group.length === 0) return [];
    const values = group.map((one) => one.value);
    return [{ id, own: self ? READ[id](self) : null, median: median(values), lowest: Math.min(...values), highest: Math.max(...values), group }];
  });
}

/** How many active validators ask each commission, with a slot for that of the validator of the page even when no active one asks it. */
export function commissionSlots({ group, own }: Measure): { commission: number; validators: number; own: boolean }[] {
  const values = [...new Set([...group.map((one) => one.value), ...(own === null ? [] : [own])])].sort((a, b) => a - b);
  return values.map((commission) => ({ commission, validators: group.filter((one) => one.value === commission).length, own: commission === own }));
}

/* ------------------------------------------------------------------ Its events, day by day */

const DAY = 86_400_000;
/**
 * What the addresses read delegated to it and took from it each UTC day, moves included. Null when the service gives only
 * a part of the events: a sum over a cut list would be wrong.
 */
export function eventDays({ rows, total, from, to }: ValidatorEvents, address: string): FlowBucket[] | null {
  if (rows.length < total || to < from) return null;
  const first = Math.floor(from / DAY);
  const buckets: FlowBucket[] = Array.from({ length: Math.floor(to / DAY) - first + 1 }, (_, i) => ({ at: (first + i) * DAY, delegatedHype: 0, undelegatedHype: 0, movedHype: 0, partial: false }));
  buckets[0].partial = from % DAY !== 0;
  buckets[buckets.length - 1].partial = true;
  for (const row of rows) {
    const bucket = buckets[Math.floor(row.at / DAY) - first];
    if (!bucket) continue;
    if (row.kind === "delegated" || (row.kind === "moved" && row.to === address)) bucket.delegatedHype += row.hype;
    else bucket.undelegatedHype += row.hype;
  }
  return buckets;
}
