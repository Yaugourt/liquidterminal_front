import { niceTicks } from "@/components/socle/charts/useMeasuredWidth";
import type { Concentration, FlowWindow, LargestRow } from "@/services/validators";

/* What the two new charts of the Overview compute, in HYPE and in fractions. Checked by `scripts/charts/validators.check.mjs`. */

export interface NetSlot {
  at: number;
  partial: boolean;
  /** Delegated less undelegated on the slot, moves left out. */
  net: number;
  /** The same from the start of the window to the end of the slot. */
  total: number;
}

/** What the addresses read delegated, less what they undelegated, added up slot after slot. */
export function netBySlot({ buckets }: Pick<FlowWindow, "buckets">): NetSlot[] {
  let total = 0;
  return buckets.map((bucket) => {
    const net = bucket.delegatedHype - bucket.undelegatedHype;
    total += net;
    return { at: bucket.at, partial: bucket.partial, net, total };
  });
}

/** The marks the kit's `LineChart` puts on a scale that holds zero: their step, not the readings, says how many decimals the axis writes. */
export function netTicks(values: readonly number[]): number[] {
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const pad = (high - low || 1) * 0.06;
  return niceTicks(low - pad, (high === low ? 1 : high) + pad, 4);
}

/** The name group a validator belongs to, by the start of its name, as the service makes the groups. */
export const groupOfName = (name: string | null, groups: Concentration["groups"]) => groups.find((group) => name?.startsWith(group.label)) ?? null;

export interface Holders {
  /** The largest active validators, those of a name group first, each part by share. */
  rows: ReadonlyArray<{ row: LargestRow; grouped: boolean }>;
  /** Of the active stake: the group's validators among the rows, the others among them, and every validator not in the rows. */
  grouped: { validators: number; share: number };
  single: { validators: number; share: number };
  restShare: number;
}

export function stakeHolders(largest: readonly LargestRow[], groups: Concentration["groups"]): Holders {
  const rows = largest.map((row) => ({ row, grouped: groupOfName(row.validator.name, groups) !== null })).sort((a, b) => Number(b.grouped) - Number(a.grouped) || b.row.share - a.row.share);
  const part = (grouped: boolean) => {
    const of = rows.filter((one) => one.grouped === grouped);
    return { validators: of.length, share: of.reduce((sum, one) => sum + one.row.share, 0) };
  };
  return { rows, grouped: part(true), single: part(false), restShare: Math.max(0, 1 - Math.max(0, ...largest.map((row) => row.cumulative))) };
}
