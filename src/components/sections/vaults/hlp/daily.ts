import type { VaultsBlock } from "@/services/vaults";
import { HLP_DAILY_REASON, type HlpFollowers, type HlpResults } from "@/services/vaults/hlp-daily";
import { dayYearText } from "../shared/format";

/* The days of HLP, pure: what an absence says, the scale of the dots, and the two lines as changes from one day. */

export const DAILY_EMPTY: Readonly<Record<string, string>> = {
  [HLP_DAILY_REASON.OFF]: "Not collected yet",
  [HLP_DAILY_REASON.WAITING]: "The first reading is not made yet",
  [HLP_DAILY_REASON.NOT_COVERED]: "The data source does not cover HLP",
  [HLP_DAILY_REASON.UNREADABLE]: "The data source gives no follower count for HLP",
};

/** How far back the liquidations the days are set against go. */
export function storedText({ liquidationsSince: since }: HlpResults): string {
  if (since === null) return "Stored liquidations: not read yet";
  return since.at === null ? "Liquidations: not stored" : `Stored liquidations go back to ${dayYearText(since.at)}`;
}

/** The hours between the two readings of HLP a day goes from and to: they drift, so a day is rarely 24. */
export const hoursOf = ({ from, to }: { from: number; to: number }): number => Math.round((to - from) / 3_600_000);
/** What "a day" is here, with the hours the days drawn cover. Null with no day. */
export function daySpanText(days: readonly { from: number; to: number }[]): string | null {
  if (days.length === 0) return null;
  const hours = days.map(hoursOf);
  const [least, most] = [Math.min(...hours), Math.max(...hours)];
  return `A day runs between two readings of HLP: ${least === most ? least : `${least} to ${most}`} hours`;
}

export interface ResultDot {
  day: string;
  from: number;
  to: number;
  liquidatedUsd: number;
  resultUsd: number;
  /** One of the quarter of the days with most liquidations. */
  heavy: boolean;
  /** Past the scale: held at its edge, a ring. */
  held: boolean;
}

/**
 * One dot per day that has both figures, in the order of the liquidated value. The scale holds nine days in ten: one
 * exceptional day would flatten all the others on zero.
 */
export function resultDots(results: HlpResults): { dots: ResultDot[]; bound: number } {
  const days = results.days.flatMap((row) => (row.liquidatedUsd === null || row.liquidatedUsd <= 0 ? [] : [{ day: row.day, from: row.from, to: row.to, liquidatedUsd: row.liquidatedUsd, resultUsd: row.resultUsd }]));
  const sizes = days.map((row) => Math.abs(row.resultUsd)).sort((a, b) => a - b);
  const most = sizes[sizes.length - 1] ?? 0;
  const ninth = sizes[Math.ceil(sizes.length * 0.9) - 1] ?? 0;
  // Nothing is held when the largest day is not far from the others.
  const bound = most <= ninth * 2 ? most : ninth * 1.25;
  const heavyFrom = results.compare?.heavy.fromUsd ?? Infinity;
  return {
    dots: days.sort((a, b) => a.liquidatedUsd - b.liquidatedUsd).map((row) => ({ ...row, heavy: row.liquidatedUsd >= heavyFrom, held: Math.abs(row.resultUsd) > bound })),
    bound: bound || 1,
  };
}

/** What a block that is not read says when nothing failed: it is not collected yet, or not there to collect. Null for a failed read. */
const absence = (block: VaultsBlock<unknown> | undefined) => (block?.status === "unavailable" ? (DAILY_EMPTY[block.reasons[0]] ?? null) : null);
/** Why no day of HLP can be drawn; null when one can, or while the answer is awaited. */
export const noDays = (block: VaultsBlock<HlpResults> | undefined): string | null => absence(block) ?? (block?.data && block.data.days.length === 0 ? "No closed day yet" : null);
/** The same for the days set against what was liquidated. */
export function noLiquidationDays(block: VaultsBlock<HlpResults> | undefined): string | null {
  const data = block?.data;
  if (!data) return absence(block);
  if (resultDots(data).dots.length > 0) return null;
  return data.liquidationsSince?.at == null ? storedText(data) : "No day with both figures yet";
}

/** Round marks of a log scale inside `low..high`: 1, 2 and 5 times the powers of ten, or fewer of them when that is more than `most`. */
export function logMarks(low: number, high: number, most: number): number[] {
  const inside = (factors: readonly number[]) => {
    const marks: number[] = [];
    for (let power = Math.floor(Math.log10(low)); power <= Math.ceil(Math.log10(high)); power++) for (const k of factors) if (k * 10 ** power >= low && k * 10 ** power <= high) marks.push(k * 10 ** power);
    return marks;
  };
  const sets = [inside([1, 2, 5]), inside([1, 3]), inside([1])];
  return sets.find((marks) => marks.length <= most && marks.length > 0) ?? sets[0].slice(0, most);
}

/** Both lines as the change since the first reading they share: one unit for a count of people and an amount of money. */
export function changeLines(data: HlpFollowers) {
  const { change } = data;
  if (!change || change.followers[0] <= 0 || change.valueUsd[0] <= 0) return null;
  const [people, worth] = [change.followers[0], change.valueUsd[0]];
  return {
    from: change.from,
    // The count of the first day may be a few minutes before the reading of the value it goes with.
    followers: data.followers.filter((row) => row.at >= change.from - 86_400_000).map((row) => ({ at: row.at, value: row.count / people - 1, count: row.count })),
    value: data.value.filter((row) => row.at >= change.from).map((row) => ({ at: row.at, value: row.usd / worth - 1, usd: row.usd })),
  };
}
