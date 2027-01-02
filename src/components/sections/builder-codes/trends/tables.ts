import type { BuilderCodesActive, BuilderCodesDailyConcentration, BuilderCodesDailyFees, BuilderCodesPairs, BuilderCodesTrends } from "@/services/builder-codes";

/* The rows of the tables of the Trends tab and the weeks of its heat grid. Pure arithmetic on the series the page already reads. */

type Series = ReadonlyArray<number | null>;

/** The sum of a series over some days, or null when one of them was not read. */
function sumWhole(values: Series, indexes: readonly number[]): number | null {
  let sum = 0;
  for (const index of indexes) {
    const value = values[index];
    if (value == null) return null;
    sum += value;
  }
  return sum;
}

export interface LargestRow {
  id: string;
  /** Null: the line of every other builder. */
  builder: BuilderCodesDailyFees["builders"][number] | null;
  count: number;
  total: number;
  share: number;
  /** Its own largest day. */
  best: { day: string; fees: number } | null;
  daysPaid: number;
}

/** The largest builders of the range as rows, the others on the last one. The share is of the days read. */
export function largestRows(data: BuilderCodesDailyFees): LargestRow[] {
  const whole = data.total.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const line = (id: string, builder: LargestRow["builder"], count: number, fees: Series): LargestRow => {
    let best: LargestRow["best"] = null;
    let total = 0;
    let daysPaid = 0;
    for (const [index, value] of fees.entries()) {
      if (value === null) continue;
      total += value;
      if (value > 0) daysPaid += 1;
      if (value > 0 && (best === null || value > best.fees)) best = { day: data.days[index], fees: value };
    }
    return { id, builder, count, total, share: whole > 0 ? total / whole : 0, best, daysPaid };
  };
  return [...data.builders.map((builder) => line(builder.address, builder, 1, builder.fees)), ...(data.others.count > 0 ? [line("others", null, data.others.count, data.others.fees)] : [])];
}

/** The day of the week of a UTC day, Monday first. */
const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

export interface HeatWeek {
  start: string;
  end: string;
  total: number;
}

/**
 * Each of the largest builders' part of the fees of each week, Monday to Sunday. A week not fully read is left out, a day
 * or some builders (`missingFrom`, the first day one of them lacks): the part of each would be a part of too little.
 */
export function weekShares(data: BuilderCodesDailyFees, missingFrom: string | null): { weeks: HeatWeek[]; shares: Array<Array<number | null>>; most: number; left: number } {
  const weeks: HeatWeek[] = [];
  const shares: Array<Array<number | null>> = data.builders.map(() => []);
  let left = 0;
  for (let at = data.days.findIndex((day) => weekday(day) === 0); at >= 0 && at + 7 <= data.days.length; at += 7) {
    const indexes = Array.from({ length: 7 }, (_, step) => at + step);
    const total = sumWhole(data.total, indexes);
    if (total === null || total <= 0 || (missingFrom !== null && data.days[at + 6] >= missingFrom)) {
      left += 1;
      continue;
    }
    weeks.push({ start: data.days[at], end: data.days[at + 6], total });
    data.builders.forEach((builder, row) => {
      const own = sumWhole(builder.fees, indexes);
      shares[row].push(own === null ? null : own / total);
    });
  }
  return { weeks, shares, most: Math.max(0, ...shares.flat().filter((share) => share !== null)), left };
}

export interface TrendsDayRow {
  day: string;
  fees: number | null;
  pairs: number | null;
  newPairs: number | null;
  perPair: number | null;
  active: number | null;
  top10: number | null;
}

/** One value of a series of another block on this day: the blocks are read together, but each keeps its own days. */
const on = (block: { days: readonly string[] } | null, values: Series | undefined, day: string): number | null => {
  const index = block ? block.days.indexOf(day) : -1;
  return index < 0 ? null : (values?.[index] ?? null);
};

export const perPairOf = (fees: Series, pairs: Series): Array<number | null> => fees.map((value, index) => (value === null || !pairs[index] ? null : value / (pairs[index] as number)));

/** Every day of the range on one line, newest first. */
export function dayRows({ fees, pairs, active, concentration }: Pick<BuilderCodesTrends, "fees" | "pairs" | "active" | "concentration">): TrendsDayRow[] {
  const [f, p, a, c]: [BuilderCodesDailyFees | null, BuilderCodesPairs | null, BuilderCodesActive | null, BuilderCodesDailyConcentration | null] = [fees.data, pairs.data, active.data, concentration.data];
  const days = p?.days ?? f?.days ?? [];
  return days
    .map((day) => {
      const [money, users] = [on(f, f?.total, day), on(p, p?.pairs, day)];
      return { day, fees: money, pairs: users, newPairs: on(p, p?.newPairs, day), perPair: money === null || !users ? null : money / users, active: on(a, a?.active, day), top10: on(c, c?.top10, day) };
    })
    .reverse();
}
