import type { Delegators, FlowEvents, SetRow, StakerRow, Tier, TierKey, ValidatorRef } from "@/services/validators";

/*
 * What the charts of the Validators section compute from the answers of the service, all in HYPE and in fractions. Pure
 * arithmetic, checked by `scripts/charts/validators.check.mjs`.
 */

const sum = <T>(rows: readonly T[], value: (row: T) => number): number => rows.reduce((total, row) => total + value(row), 0);

/* ------------------------------------------------------------------ Where the stake of a validator comes from */

export interface StakePart {
  id: string;
  /** Null for a part that is not one address. */
  address: string | null;
  kind: "address" | "otherKnown" | "notRead";
  hype: number;
  share: number;
  /** How many addresses the part holds; null when it is not known. */
  addresses: number | null;
}

/**
 * The stake of a validator in parts that add up to all of it: its largest known delegators, the other known ones, and what
 * comes from addresses the service does not read (it reads the largest stakers only). Null when it cannot be split.
 */
export function stakeOrigin({ rows, hype, shareOfItsStake }: Delegators, stake: number, shown = 5): StakePart[] | null {
  if (stake <= 0 || shareOfItsStake === null) return null;
  const sorted = [...rows].sort((a, b) => b.hype - a.hype);
  const parts = sorted.slice(0, shown).map((row): StakePart => ({ id: row.address, address: row.address, kind: "address", hype: row.hype, share: row.hype / stake, addresses: 1 }));
  const others = sorted.slice(shown);
  if (others.length > 0) parts.push({ id: "otherKnown", address: null, kind: "otherKnown", hype: sum(others, (row) => row.hype), share: sum(others, (row) => row.hype) / stake, addresses: others.length });
  const left = stake - hype;
  // The register and the delegations are two readings: a small difference the other way is not a negative part.
  if (left > 0) parts.push({ id: "notRead", address: null, kind: "notRead", hype: left, share: left / stake, addresses: null });
  return parts;
}

/* ------------------------------------------------------------------ Many addresses, little HYPE */

export interface TierSplit {
  key: TierKey | "none";
  label: string;
  addresses: number;
  hype: number;
  shareOfAddresses: number;
  shareOfHype: number;
}

/** The stakers of each tier and the HYPE they hold, the largest tier first, those under the lowest tier last. Null while the list of every staker is not read. */
export function tierSplit(tiers: readonly Tier[], underLowestTier: { addresses: number; hype: number } | null): TierSplit[] | null {
  if (underLowestTier === null || tiers.some((tier) => tier.all === null)) return null;
  const rows = [
    ...[...tiers].sort((a, b) => b.aboveHype - a.aboveHype).map((tier) => ({ key: tier.key as TierSplit["key"], label: tier.label, addresses: tier.all?.addresses ?? 0, hype: tier.all?.hype ?? 0 })),
    { key: "none" as const, label: "No tier", ...underLowestTier },
  ];
  const addresses = sum(rows, (row) => row.addresses);
  const hype = sum(rows, (row) => row.hype);
  return addresses > 0 && hype > 0 ? rows.map((row) => ({ ...row, shareOfAddresses: row.addresses / addresses, shareOfHype: row.hype / hype })) : null;
}

/** How many of the addresses listed stake with 1, 2, 3... validators; `most` and more share the last slot. A slot of zero stays. */
export function validatorsPerAddress(rows: readonly StakerRow[], most = 8): number[] {
  const slots = Array.from({ length: most }, () => 0);
  for (const row of rows) if (row.validators > 0) slots[Math.min(most, row.validators) - 1]++;
  return slots;
}

/* ------------------------------------------------------------------ Stake moved from one validator to another */

export interface MovedStake {
  address: string;
  ref: ValidatorRef | null;
  outHype: number;
  inHype: number;
  netHype: number;
}
export interface Moves {
  rows: readonly MovedStake[];
  moves: number;
  hype: number;
  /** The address with the most moves, and its part of them and of the HYPE moved: one address can be the whole picture. */
  busiest: { address: string; moves: number; hype: number } | null;
}

/** What each validator lost and gained by moves, the largest total first. Null when the service gives only a part of the events: a sum over a cut list would be wrong. */
export function movesByValidator({ rows, total, validators }: FlowEvents): Moves | null {
  if (rows.length < total) return null;
  const moved = rows.filter((row) => row.kind === "moved" && row.from !== null && row.to !== null);
  const own = new Map<string, MovedStake>();
  const of = (address: string) => {
    const known = own.get(address) ?? { address, ref: validators.find((one) => one.address === address) ?? null, outHype: 0, inHype: 0, netHype: 0 };
    own.set(address, known);
    return known;
  };
  const by = new Map<string, { address: string; moves: number; hype: number }>();
  for (const row of moved) {
    of(row.from as string).outHype += row.hype;
    of(row.to as string).inHype += row.hype;
    const mover = by.get(row.address) ?? { address: row.address, moves: 0, hype: 0 };
    by.set(row.address, { ...mover, moves: mover.moves + 1, hype: mover.hype + row.hype });
  }
  return {
    rows: [...own.values()].map((row) => ({ ...row, netHype: row.inHype - row.outHype })).sort((a, b) => b.inHype + b.outHype - (a.inHype + a.outHype)),
    moves: moved.length,
    hype: sum(moved, (row) => row.hype),
    busiest: [...by.values()].sort((a, b) => b.moves - a.moves)[0] ?? null,
  };
}

/* ------------------------------------------------------------------ Blocks missed */

export interface UptimeFacts {
  /** The active validators with an uptime, the lowest first. */
  rows: ReadonlyArray<{ row: SetRow; uptime: number }>;
  whole: number;
  /** Not active, or not read: they have no uptime, which is not an uptime of zero. */
  without: number;
}

export function uptimeFacts(rows: readonly SetRow[], window: "day" | "week" | "month"): UptimeFacts {
  const read = rows.flatMap((row) => (row.status === "active" && row.uptime ? [{ row, uptime: row.uptime[window] }] : []));
  return { rows: read.sort((a, b) => a.uptime - b.uptime || a.row.rank - b.row.rank), whole: read.filter((one) => one.uptime === 1).length, without: rows.length - read.length };
}
