import type { BuilderCodesBuilder, BuilderCodesHistory, BuilderCodesHistoryMonth } from "@/services/builder-codes";
import { medianOf } from "../shared/median";

/* One builder, day by day: what the panels under its history draw, and the rows of the table of days. Pure arithmetic on the block the back sends. */

type Series = Array<number | null>;

/** One series over another, day by day: null where one of them is not there, or where there is nothing to divide by. */
export const ratioOf = (part: ReadonlyArray<number | null>, whole: ReadonlyArray<number | null>, factor = 1): Series =>
  part.map((value, index) => {
    const under = whole[index];
    return value === null || under == null || under <= 0 ? null : (value / under) * factor;
  });

export interface DayRow {
  day: string;
  fees: number | null;
  users: number | null;
  newUsers: number | null;
  volume: number | null;
  perUser: number | null;
  bp: number | null;
}

/** What one builder's days say: the fees per user, the fee in basis points, the new users beside the returning ones. */
export function daysView(history: BuilderCodesHistory) {
  const { days, fees, users } = history;
  const newUsers = history.newUsers ?? null;
  const volume = history.volume ?? null;
  const perUser = ratioOf(fees, users);
  const bp = volume ? ratioOf(fees, volume, 10_000) : null;
  const rows = days.map((day, i): DayRow => ({ day, fees: fees[i], users: users[i], newUsers: newUsers?.[i] ?? null, volume: volume?.[i] ?? null, perUser: perUser[i], bp: bp?.[i] ?? null }));
  const found = newUsers ? newUsers.reduce<number>((sum, value) => sum + (value ?? 0), 0) : null;
  return {
    perUser,
    bp,
    newUsers,
    /** The users of the day who had used this builder before. */
    returning: newUsers ? users.map((value, i) => (value === null || newUsers[i] === null ? null : value - (newUsers[i] as number))) : null,
    /** People who came for the first time over the days read: each is new once, so these can be added up. */
    found,
    newShare: newUsers ? medianOf(ratioOf(newUsers, users)) : null,
    perUserMedian: medianOf(perUser),
    bpMedian: bp ? medianOf(bp) : null,
    /** Newest first; the days whose file is still to come are not rows. */
    rows: rows.filter((row) => row.day <= history.lastDay).reverse(),
  };
}

/** The best month among those read whole; a month still running or cut is compared with none. */
export function bestMonth(months: readonly BuilderCodesHistoryMonth[]): BuilderCodesHistoryMonth | null {
  return months.filter((month) => month.whole && month.fees !== null).reduce<BuilderCodesHistoryMonth | null>((best, month) => (best === null || (month.fees as number) > (best.fees as number) ? month : best), null);
}

/** Two reads further apart than this are not compared in one figure (the rule of the back). */
const SAME_MINUTE_MS = 60_000;

/**
 * The ten largest users beside everybody else. The users and the total are two reads: without a total of the same minute,
 * or under their own sum, the others are not known and no share is given.
 */
export function userParts({ profile, users }: Pick<BuilderCodesBuilder, "profile" | "users">) {
  const rows = users.data?.rows ?? [];
  const sum = rows.reduce((total, row) => total + row.builderFees, 0);
  const whole = profile.data;
  const together = whole !== null && profile.readAt !== null && users.readAt !== null && Math.abs(profile.readAt - users.readAt) <= SAME_MINUTE_MS && whole.builderFees >= sum && whole.builderFees > 0;
  return {
    rows,
    total: together ? whole.builderFees : null,
    top: together ? sum / whole.builderFees : null,
    others: together ? { fees: whole.builderFees - sum, count: Math.max(0, whole.users - rows.length) } : null,
  };
}
