import type { FileWindow, LeaderboardQuery, LeaderboardSort, LeaderboardSource } from "@/services/traders";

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
