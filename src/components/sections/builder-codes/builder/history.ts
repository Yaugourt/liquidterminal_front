import type { BuilderCodesHistory } from "@/services/builder-codes";

/* What the panel "Is this app growing, or was it one good week?" draws. Pure arithmetic on the block the back sends. */

type Series = Array<number | null>;

function median(values: readonly (number | null)[]): number | null {
  const sorted = values.filter((value): value is number => value !== null).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The fees in two parts, the best days in a row and the others, and the days without a figure in two kinds. */
export function historyView({ days, fees, users, newUsers, best, lastDay, recentDays }: BuilderCodesHistory) {
  const inBest = (day: string) => best !== null && day >= best.from && day <= best.to;
  const bestFees: Series = days.map((day, i) => (inBest(day) ? fees[i] : null));
  const otherFees: Series = days.map((day, i) => (inBest(day) ? null : fees[i]));
  return {
    bestFees,
    otherFees,
    /** Null when the new users are served: the panel under then draws these users as its whole bars. */
    usersChart: newUsers ? null : users,
    /** Days after the last file read: their files land one to three days late. */
    toCome: days.filter((day) => day > lastDay),
    /** Days before it that have no figure all the same. */
    missed: days.filter((day, i) => day <= lastDay && fees[i] === null),
    /** The days the last ones are compared with. */
    /** How many of the last days were read: the median is over those. */
    recentRead: fees.filter((_, index) => days[index] <= lastDay).slice(-recentDays).filter((value) => value !== null).length,
    beforeDays: Math.max(0, days.filter((day) => day <= lastDay).length - recentDays),
  };
}

export interface HistoryWeek {
  from: string;
  to: string;
  /** Null when one of the seven days has no figure. */
  fees: number | null;
  medianFees: number | null;
  medianUsers: number | null;
  /** People new to this builder over the seven days: each is new once, so they add up. Null when a day is missing. */
  newUsers: number | null;
}

/** The window in whole blocks of seven days ending on the last day read, oldest first. */
export function historyWeeks({ days, fees, users, newUsers, lastDay }: BuilderCodesHistory): HistoryWeek[] {
  const end = days.indexOf(lastDay) + 1;
  const out: HistoryWeek[] = [];
  for (let to = end; to >= 7; to -= 7) {
    const week = fees.slice(to - 7, to);
    const found = newUsers?.slice(to - 7, to) ?? [null];
    out.unshift({ from: days[to - 7], to: days[to - 1], fees: week.includes(null) ? null : week.reduce<number>((sum, value) => sum + (value ?? 0), 0), medianFees: median(week), medianUsers: median(users.slice(to - 7, to)), newUsers: found.includes(null) ? null : found.reduce<number>((sum, value) => sum + (value ?? 0), 0) });
  }
  return out;
}
