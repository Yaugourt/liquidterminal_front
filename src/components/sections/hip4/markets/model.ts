import { HIP4_REASON, type Block, type Hip4Category, type Hip4CategoryCounts, type Hip4ListedMarket, type Hip4MarketPrice, type Hip4Markets, type Hip4MarketsQuery, type Hip4ScheduleDay } from "@/services/hip4";
import { lastPrice } from "../deployer/model";
import { CATEGORY_ORDER } from "./labels";

/**
 * The pure model of the Markets tab: what the panels and the Report take from the answer, with no React in it. A figure
 * that was not read is `null`, never 0.
 */

const readTimes = (answer: Hip4Markets | null): number[] => {
  if (!answer) return [];
  const blocks: Block<unknown>[] = [answer.glance, answer.schedule, answer.awaiting, answer.odds, answer.table];
  return blocks.flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
};

/** The newest read time among the blocks that have figures: what the top bar shows. */
export function newestReadAt(answer: Hip4Markets | null): number | null {
  const times = readTimes(answer);
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function oldestReadAt(answer: Hip4Markets | null): number | null {
  const times = readTimes(answer);
  return times.length === 0 ? null : Math.min(...times);
}

/** True when the titles of a block are the numbers of the markets, because the template registry has no copy yet. */
export const titlesMissing = (block: Block<unknown> | null | undefined): boolean => block?.reasons.includes(HIP4_REASON.templatesNoCopy) ?? false;

/** A part of a whole as a fraction, null when either is not known or the whole is 0. */
export const fraction = (part: number | null, whole: number | null): number | null => (part === null || whole === null || whole <= 0 ? null : part / whole);

/* ------------------------------------------------------------------ */
/* The closing schedule                                                */
/* ------------------------------------------------------------------ */

export interface ScheduleFacts {
  /** Live markets that close on the days shown. */
  within: number;
  /** The first of the days with the most of them; null when none closes on any day shown. */
  busiest: { at: number; total: number } | null;
}

export function scheduleFacts(days: readonly Hip4ScheduleDay[]): ScheduleFacts {
  return {
    within: days.reduce((sum, day) => sum + day.total, 0),
    busiest: days.reduce<ScheduleFacts["busiest"]>((best, day) => (day.total > (best?.total ?? 0) ? { at: day.at, total: day.total } : best), null),
  };
}

/** The categories that close on at least one of the days, the bottom of the stack first. */
export const scheduleCategories = (days: readonly Hip4CategoryCounts[]): Hip4Category[] => CATEGORY_ORDER.filter((category) => days.some((day) => (day.byCategory[category] ?? 0) > 0));

/* ------------------------------------------------------------------ */
/* The list                                                            */
/* ------------------------------------------------------------------ */

export type Hip4MarketsFilters = Pick<Hip4MarketsQuery, "category" | "deployer" | "status" | "q">;

export const NO_FILTERS: Hip4MarketsFilters = { category: null, deployer: null, status: null, q: null };

/** How many of the filters and the search are set. */
export const filtersSet = ({ category, deployer, status, q }: Hip4MarketsQuery): number => [category, deployer, status, q].filter((value) => value !== null).length;

/**
 * The price a row can show: the last trade of a live market. A market past its closing time shows none, since what was
 * paid before it closed says nothing about a result that is not in yet.
 */
export const shownPrice = (row: { status: Hip4ListedMarket["status"]; price: Hip4MarketPrice }): number | null => (row.status === "awaiting" ? null : lastPrice(row.price));
