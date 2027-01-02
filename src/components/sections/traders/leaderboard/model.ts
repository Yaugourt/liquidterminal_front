import type { FileWindow, LeaderboardQuery, LeaderboardRow, LeaderboardSort, LeaderboardSource } from "@/services/traders";

/** Rows asked at a time: 25 on a screen, 10 on a phone. */
export const STEP_SCREEN = 25;
export const STEP_PHONE = 10;

export const DEFAULT_QUERY: LeaderboardQuery = { source: "listed", window: "week", sort: "gains", limit: STEP_SCREEN, q: "", noVolume: false };

export const SOURCE_TEXT: Record<LeaderboardSource, string> = { listed: "Listed accounts", ranked: "All addresses" };
export const SORT_TEXT: Record<LeaderboardSort, string> = { gains: "Largest gains", losses: "Largest losses", volume: "Volume", value: "Account value", roi: "ROI" };

/** The data source ranks 7 days, 30 days and all time, from the largest down, by result or volume. */
const RANKED_WINDOW: Record<FileWindow, boolean> = { day: false, week: true, month: true, allTime: true };
const RANKED_SORT: Record<LeaderboardSort, string | null> = {
  gains: null,
  volume: null,
  losses: "The data source ranks from the largest down only",
  value: "The data source does not rank by account value",
  roi: "The data source gives no return: its percent is the result divided by the volume",
};

/** The reason a choice cannot be given, before the API says it; null when it can. */
export function windowReason(source: LeaderboardSource, window: FileWindow): string | null {
  return source === "ranked" && !RANKED_WINDOW[window] ? "The data source ranks 7 days, 30 days and all time" : null;
}
export function sortReason(query: Pick<LeaderboardQuery, "source" | "noVolume">, sort: LeaderboardSort): string | null {
  if (query.source === "ranked") return RANKED_SORT[sort];
  if (query.noVolume && sort === "roi") return "No return without volume in the window";
  return null;
}

/** A new choice made one the source can give, its rows back to one step. */
export function nextQuery(current: LeaderboardQuery, change: Partial<LeaderboardQuery>, step: number): LeaderboardQuery {
  const next = { ...current, ...change };
  if (next.source === "ranked") {
    if (windowReason("ranked", next.window)) next.window = "week";
    if (RANKED_SORT[next.sort]) next.sort = "gains";
    next.noVolume = false;
    next.q = "";
  }
  if (next.noVolume && next.sort === "roi") next.sort = "gains";
  if (!("limit" in change)) next.limit = step;
  return next;
}

/** A search the API takes: an address or a part of one, in hex. */
export const SEARCH_PATTERN = /^(0x)?[0-9a-f]{1,40}$/;

/** The figure a row is ranked by. */
export function measureOf(row: LeaderboardRow, sort: LeaderboardSort): number {
  if (sort === "volume") return row.volume;
  if (sort === "value") return row.account ?? 0;
  if (sort === "roi") return row.roi ?? 0;
  return row.result;
}

/** What the ranking answers, by its order. */
const RANK_QUESTION: Record<LeaderboardSort, string> = {
  gains: "Who won the most?",
  losses: "Who lost the most?",
  volume: "Who traded the most?",
  value: "Who trades with the largest account?",
  roi: "Who had the best return?",
};

/** The title of a drawing: by account value, the accounts with no volume are another question. */
export const rankQuestion = ({ sort, noVolume }: Pick<LeaderboardQuery, "sort" | "noVolume">) => (sort === "value" && noVolume ? "Who holds the most without trading?" : RANK_QUESTION[sort]);

/** Who a ranking is made of. The listed accounts with no volume in the window are never ranked with the ones that traded. */
export const populationText = ({ source, noVolume }: Pick<LeaderboardQuery, "source" | "noVolume">) => (source === "ranked" ? "all addresses" : noVolume ? "listed accounts with no volume" : "listed accounts that traded");

/** What a result is set against: the volume that made it, or the size of the account. */
export type Against = "volume" | "account";

export interface ResultDot {
  row: LeaderboardRow;
  x: number;
  /** The size of the gain or of the loss, always above zero. */
  size: number;
  gain: boolean;
}

/** The rows with a result and the other figure above zero; the others are counted, never placed at a corner of the scale. */
export function resultDots(rows: readonly LeaderboardRow[], against: Against): { dots: ResultDot[]; left: number } {
  const dots = rows.flatMap((row): ResultDot[] => {
    const x = against === "volume" ? row.volume : row.account;
    return x !== null && x > 0 && row.result !== 0 ? [{ row, x, size: Math.abs(row.result), gain: row.result > 0 }] : [];
  });
  return { dots, left: rows.length - dots.length };
}

/** The middle of a list; null for an empty one. */
export function middle(values: readonly number[]): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length === 0 ? null : sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** The median result over what it is set against, its sign kept: of a table of losses it is below zero. */
export const medianShare = (dots: readonly ResultDot[]) => middle(dots.map((dot) => dot.row.result / dot.x));
