import {
  HIP4_SETTLED_REASON,
  HIP4_SETTLED_ROWS_MAX,
  type Hip4Settled,
  type Hip4SettledDay,
  type Hip4SettledGlance,
  type Hip4SettledQuery,
  type Block,
} from "@/services/hip4";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { dayText } from "./labels";

/**
 * The pure model of the Settled tab: what the panels and the Report take from the answer, with no React in it. A figure
 * that was not read is `null`, never 0.
 */

const DAY_MS = 86_400_000;

/* ------------------------------------------------------------------ */
/* Read times and what could not be read                               */
/* ------------------------------------------------------------------ */

const readTimes = (answer: Hip4Settled | null): number[] => {
  if (!answer) return [];
  const blocks: Block<unknown>[] = [answer.glance, answer.days, answer.awaiting, answer.breakdown, answer.table];
  return blocks.flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
};

/** The newest read time among the blocks that have figures: what the top bar shows. */
export function newestReadAt(answer: Hip4Settled | null): number | null {
  const times = readTimes(answer);
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function oldestReadAt(answer: Hip4Settled | null): number | null {
  const times = readTimes(answer);
  return times.length === 0 ? null : Math.min(...times);
}

/**
 * What stands between the page and every result figure: the tracker is switched off, its store has not been written, or
 * it holds no result yet. `null` when there are results to draw, or when the blocks are missing for another reason.
 */
export function noResults(answer: Hip4Settled): "off" | "no-copy" | "none" | null {
  const { glance } = answer;
  if (glance.data === null) {
    if (glance.reasons.includes(HIP4_SETTLED_REASON.off)) return "off";
    return glance.reasons.includes(HIP4_SETTLED_REASON.noCopy) ? "no-copy" : null;
  }
  return glance.data.results === 0 ? "none" : null;
}

/** The one line a whole page says when its history is not whole yet; `null` when it is. */
export function historyLine(answer: Hip4Settled): { title: string; text: string } | null {
  const { reasons } = answer.glance;
  if (reasons.includes(HIP4_SETTLED_REASON.seeding)) return { title: "The history is still being filled", text: "Older results are missing from the counts and from the list." };
  if (reasons.includes(HIP4_SETTLED_REASON.providerLate)) return { title: "HypeDexer is behind", text: "Its results have not been read for over 3 hours: the latest of the recurring markets may be missing." };
  return null;
}

/** Which markets the results from `from` on are about, when it is not every market; `null` when it is. */
export function recurringOnlyNote({ coverage: { followedSince } }: Hip4SettledGlance, from: number | null, readAt: number | null): string | null {
  if (followedSince === null) return "Only the protocol's recurring markets are held so far";
  return from !== null && from < followedSince ? `Before ${dayText(followedSince, readAt)}, only the protocol's recurring markets are held` : null;
}

/** What the counts of the page leave out, a short line each. */
export function coverageNotes(glance: Hip4SettledGlance, readAt: number | null): string[] {
  const { results, coverage } = glance;
  const { since, pending, unread } = coverage;
  const recurringOnly = recurringOnlyNote(glance, since, readAt);
  const notes: string[] = recurringOnly === null ? [] : [recurringOnly];
  if (results >= HIP4_SETTLED_ROWS_MAX) notes.push(`The newest ${formatCount(HIP4_SETTLED_ROWS_MAX)} results are held`);
  if (pending > 0) notes.push(`${formatCount(pending)} more left the list: result still to be read`);
  if (unread > 0) notes.push(`${formatCount(unread)} left the list and their result could not be read: in no count`);
  return notes;
}

/** The intervals not followed, on one line: how many, and the latest; `null` when there is none. */
export function gapLine({ coverage }: Hip4SettledGlance, readAt: number | null, clock: (at: number) => string): string | null {
  const latest = coverage.gaps[coverage.gaps.length - 1];
  if (!latest) return null;
  const count = coverage.gaps.length;
  const when = (at: number) => `${dayText(at, readAt)} ${clock(at)}`;
  const span = latest.to === null ? `since ${when(latest.from)} UTC` : `${when(latest.from)} to ${when(latest.to)} UTC`;
  return `${count === 1 ? "One interval was" : `${formatCount(count)} intervals were`} not followed${count === 1 ? ", " : ", the latest "}${span}: a market that settled then may be missing.`;
}

/* ------------------------------------------------------------------ */
/* Days                                                                */
/* ------------------------------------------------------------------ */

export type Range = "30d" | "90d" | "all";

/** The days of the range: the last 30 or 90 of the series, or all of them. */
export const rangeDays = (points: readonly Hip4SettledDay[], range: Range): Hip4SettledDay[] => (range === "all" ? [...points] : points.slice(-(range === "30d" ? 30 : 90)));

export const dayTotal = (day: Hip4SettledDay): number => day.yes + day.no + day.fraction;

export interface DaysFacts {
  /** Results of the days shown. */
  results: number;
  days: number;
  /** The latest of the days with the most results; null when no day has one. */
  busiest: { at: number; results: number } | null;
  /**
   * The mean over the days followed whole: the day of the last reading (still running), the partial ones and those before
   * every market was followed are left out, since a count of the recurring markets alone is not the same measure.
   */
  average: { value: number; days: number } | null;
}

export function daysFacts(points: readonly Hip4SettledDay[], readAt: number | null, followedSince: number | null): DaysFacts {
  const busiest = points.reduce<DaysFacts["busiest"]>((best, day) => (dayTotal(day) > 0 && dayTotal(day) >= (best?.results ?? 0) ? { at: day.at, results: dayTotal(day) } : best), null);
  const whole = points.filter((day) => followedSince !== null && day.at >= followedSince && !day.partial && (readAt === null || day.at + DAY_MS <= readAt));
  return {
    results: points.reduce((sum, day) => sum + dayTotal(day), 0),
    days: points.length,
    busiest,
    average: whole.length === 0 ? null : { value: whole.reduce((sum, day) => sum + dayTotal(day), 0) / whole.length, days: whole.length },
  };
}

/* ------------------------------------------------------------------ */
/* The table                                                           */
/* ------------------------------------------------------------------ */

export type Hip4SettledFilters = Pick<Hip4SettledQuery, "category" | "deployer" | "result" | "detail" | "q">;

export const NO_FILTERS: Hip4SettledFilters = { category: null, deployer: null, result: null, detail: null, q: null };

/** How many of the filters and the search are set. */
export const filtersSet = ({ category, deployer, result, detail, q }: Hip4SettledQuery): number => [category, deployer, result, detail, q].filter((value) => value !== null).length;

/** The search as the route reads it: trimmed, and nothing when empty. */
export const searchOf = (text: string): string | null => text.trim() || null;
