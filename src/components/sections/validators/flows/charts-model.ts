import type { Queue, QueueHistory } from "@/services/validators";
import { byDay } from "../shared/days";

/*
 * What the Flows tab computes from its answer beyond `shared/charts-model.ts`, all in HYPE and in fractions. Pure
 * arithmetic, checked by `scripts/charts/validators-people.check.mjs`.
 */

export interface QueueRank {
  id: string;
  rank: number;
  address: string;
  hype: number;
  /** Of all the HYPE waiting. */
  share: number;
  /** What this withdrawal and every larger one hold of all the HYPE waiting. */
  cumulative: number;
}
export interface QueueWeight {
  ranks: QueueRank[];
  /** The largest one, the ten largest, and every one listed: a step that is not smaller than the list is left out. */
  tops: { top: number; hype: number; share: number }[];
  /** The withdrawals the service does not list: their count and HYPE are what the totals leave. Null when all are listed. */
  rest: { withdrawals: number; hype: number; share: number } | null;
}

/** How much of the whole queue sits in its largest withdrawals. Null when nothing is waiting or listed. */
export function queueWeight({ rows, hype, withdrawals }: Pick<Queue, "rows" | "hype" | "withdrawals">): QueueWeight | null {
  if (hype <= 0 || rows.length === 0) return null;
  const share = (value: number) => Math.min(1, value / hype);
  let held = 0;
  const ranks = [...rows]
    .sort((a, b) => b.hype - a.hype)
    .map((row, index): QueueRank => {
      held += row.hype;
      return { id: `${row.address}-${row.startedAt}-${index}`, rank: index + 1, address: row.address, hype: row.hype, share: share(row.hype), cumulative: share(held) };
    });
  const tops = [...new Set([1, 10, ranks.length].filter((top) => top <= ranks.length))].map((top) => {
    const sum = ranks.slice(0, top).reduce((total, row) => total + row.hype, 0);
    return { top, hype: sum, share: share(sum) };
  });
  const left = Math.max(0, hype - held);
  return { ranks, tops, rest: withdrawals > ranks.length ? { withdrawals: withdrawals - ranks.length, hype: left, share: share(left) } : null };
}

export type QueueDay = QueueHistory["days"][number];

/** The kept readings of the queue, one slot a UTC day from the first to the last; a day without a reading is null. */
export const queueByDay = (d: QueueHistory) => byDay(d.days.map((row) => ({ ...row, at: Date.parse(`${row.day}T00:00:00Z`) })), (row) => row.queuedHype);
