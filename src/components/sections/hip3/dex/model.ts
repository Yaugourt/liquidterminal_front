import type { Block, Hip3DexHistoryData, Hip3DexMarketRow, Hip3DexPage, Hip3DexSettings } from "@/services/hip3";

/**
 * The pure model of the page of one HIP-3 DEX: what the panels and the Report take from the answers, with no React in
 * it. An unknown figure is `null`, never 0; a real 0 (a halted DEX has no volume) is a fact and stays 0.
 */

const BLOCKS = (page: Hip3DexPage): ReadonlyArray<Block<unknown>> => [page.identity, page.ribbon, page.caps, page.markets, page.oracle, page.settings, page.roles];

/** The newest read time among the blocks that have figures: what the top bar shows, so it is never older than a panel. */
export function newestReadAt(page: Hip3DexPage): number | null {
  const times = BLOCKS(page).flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function oldestReadAt(page: Hip3DexPage): number | null {
  const times = BLOCKS(page).flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
  return times.length === 0 ? null : Math.min(...times);
}

/** The id of the Perpetuals market behind a row, without its DEX prefix: what the page writes in a table of this DEX. */
export const marketName = (row: { id: string; name: string }) => row.name;

/** Whether the markets of the list are all halted (the DEX is stopped, or none of its markets is read). */
export const noneLive = (rows: readonly Hip3DexMarketRow[]) => rows.length > 0 && rows.every((row) => row.status !== "live");

/** True when no row has a value for a column: the column is folded away instead of drawing a dash on every row. */
export const columnEmpty = (rows: readonly Hip3DexMarketRow[], value: (row: Hip3DexMarketRow) => unknown): boolean => rows.length > 0 && rows.every((row) => value(row) == null);

/** The markets that match a search (a name) and a category, in the order the back gives them. */
export function filterMarkets(rows: readonly Hip3DexMarketRow[], query: string, category: string): Hip3DexMarketRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => (needle === "" || row.name.toLowerCase().includes(needle)) && (category === "all" || row.category === category));
}

/** The categories the rows have, with how many markets each, largest first. */
export function categoryOptions(rows: readonly Hip3DexMarketRow[]): Array<{ value: string; count: number }> {
  const counts = new Map<string, number>();
  for (const row of rows) if (row.category !== null) counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/** The live markets by open interest, the biggest first: what the Report lists. */
export const liveByOi = (rows: readonly Hip3DexMarketRow[]) => rows.filter((row) => row.status === "live").sort((a, b) => (b.oiUsd ?? -1) - (a.oiUsd ?? -1) || a.id.localeCompare(b.id));

/** A gap as a sentence: `above` or `below` its oracle. */
export const gapSide = (bp: number) => (bp >= 0 ? "above" : "below");

/** A DEX's growth-mode share when the settings read it, as a count of markets. */
export function growthWords(settings: Hip3DexSettings): string | null {
  const growth = settings.growth;
  if (growth === null) return null;
  return `${growth.growth} growth, ${growth.standard} standard${growth.unknown > 0 ? `, ${growth.unknown} not read` : ""}`;
}

/* ------------------------------------------------------------------ */
/* The history                                                         */
/* ------------------------------------------------------------------ */

/** What the history of a DEX measures: the volume of each day, or the open interest at its end. */
export type DexHistoryMeasure = "volume" | "oi";

/** What a history that cannot be drawn says: a title and one line, and whether asking again can help. */
export interface DexHistoryWords {
  title: string;
  text: string;
  retry: boolean;
}

/**
 * The line that stands in for a history panel that has nothing to draw: the block is unavailable, or the DEX has no
 * row in the daily table (empty series, reason `HIP3_HISTORY_DEX_NO_ROWS`). Null when there is a series to draw.
 */
export function dexHistoryWords(block: Block<Hip3DexHistoryData>, dex: string): DexHistoryWords | null {
  const series = block.data?.series;
  if (series && series.volumeUsd.length > 0) return null;
  const reasons = block.reasons;
  if (reasons.includes("HIP3_HISTORY_DEX_NO_ROWS") || (series && series.reason === "HIP3_HISTORY_DEX_NO_ROWS")) {
    return { title: "No history for this DEX", text: `The daily table has no row for ${dex}: the service records a DEX from the day it began to watch it, and this one was not trading then.`, retry: false };
  }
  if (reasons.includes("HIP3_HISTORY_WARMING")) return { title: "History is being prepared", text: "The daily table is being read. It is ready in a few seconds.", retry: true };
  if (reasons.includes("HIP3_HISTORY_DISABLED") || reasons.includes("HIP3_HISTORY_OFF") || reasons.includes("HIP3_DISABLED")) return { title: "History is switched off", text: "The service does not keep the daily history of the DEXs, so the volume over time is not shown.", retry: false };
  if (reasons.includes("HIP3_HISTORY_NO_ROWS")) return { title: "History is not recorded yet", text: "The service records the volume and open interest of each DEX once a day, at the end of each UTC day. The first bars appear then.", retry: false };
  if (reasons.includes("HIP3_HISTORY_NO_COPY")) return { title: "History is not read yet", text: "The service has no copy of the daily table yet. It is read again by itself.", retry: false };
  return { title: "History could not be read", text: "The daily history of this DEX did not come back.", retry: true };
}

/** Reasons that describe the normal state of the history of a DEX (the table began later; a halted DEX has no row), not a fault. */
export const DEX_HISTORY_ROUTINE: ReadonlySet<string> = new Set(["HIP3_HISTORY_SINCE", "HIP3_HISTORY_DEX_NO_ROWS"]);

/**
 * The first recorded day of this DEX, when it falls inside the window, or null when the window is whole. Taken from the
 * series itself: the hourly table is shared with Perpetuals and began earlier than the first row of a HIP-3 DEX.
 */
export function recordedSince(data: Hip3DexHistoryData): string | null {
  const first = data.series.coverage.firstDay ?? data.coverage.tableFirstDay;
  return first !== null && data.days.length > 0 && first > data.days[0] ? first : null;
}

/** The values of a measure, one per day: `null` where the table has no reading (no bar, never a zero). */
export const dexHistoryValues = (data: Hip3DexHistoryData, measure: DexHistoryMeasure): ReadonlyArray<number | null> => {
  const values = measure === "volume" ? data.series.volumeUsd : data.series.oiUsd;
  return values.length === data.days.length ? values : [];
};

/* ------------------------------------------------------------------ */
/* Traders and journals: what a read that is not a table says           */
/* ------------------------------------------------------------------ */

/** What a lazy read that has no rows says: a title and a line, and whether asking again can help. */
export interface LineWords {
  title: string;
  text: string;
  retry: boolean;
}

/** The line of a traders block with no ranking (switched off, no copy yet, nobody ranked, failed). */
export function tradersWords(block: Block<unknown>, rowsCount: number | null): LineWords | null {
  if (block.status !== "unavailable" && rowsCount !== null && rowsCount > 0) return null;
  const reasons = block.reasons;
  if (reasons.includes("HIP3_TRADERS_OFF") || reasons.includes("HIP3_DISABLED")) return { title: "Top traders are switched off", text: "The service does not read the ranking of traders of the DEXs.", retry: false };
  if (reasons.includes("HIP3_TRADERS_NO_COPY")) return { title: "Top traders are not read yet", text: "The service has no copy of the ranking yet. It is read again by itself.", retry: false };
  if (reasons.includes("HIP3_TRADERS_NONE") || (block.status !== "unavailable" && rowsCount === 0)) return { title: "No trader is ranked", text: "The provider ranks nobody on this DEX.", retry: false };
  return { title: "Top traders could not be read", text: "The ranking did not come back.", retry: true };
}

/** The line of a journal with nothing to list: not started, switched off, nothing seen since it began, or failed. */
export function eventsWords(block: Block<{ since: number | null; rows: readonly unknown[] }>, sinceText: (ms: number) => string): LineWords | null {
  const data = block.data;
  if (data !== null && data.rows.length > 0) return null;
  const reasons = block.reasons;
  if (reasons.includes("HIP3_EVENTS_NOT_STARTED") || (data !== null && data.since === null)) return { title: "The journal has not started", text: "The service has not stored a first state yet, so an empty list says nothing about this DEX.", retry: false };
  if (reasons.includes("HIP3_EVENTS_OFF") || reasons.includes("HIP3_EVENTS_DISABLED") || reasons.includes("HIP3_DISABLED")) return { title: "The journal is switched off", text: "The service does not keep the changes of the DEXs.", retry: false };
  if (reasons.includes("HIP3_EVENTS_NO_COPY")) return { title: "The journal is not read yet", text: "The service has no copy of it yet. It is read again by itself.", retry: false };
  if (data !== null && data.since !== null) return { title: "No change seen", text: `Nothing changed on this DEX or its markets since the journal began, ${sinceText(data.since)}.`, retry: false };
  return { title: "The journal could not be read", text: "The list of changes did not come back.", retry: true };
}

/* ------------------------------------------------------------------ */
/* The address                                                         */
/* ------------------------------------------------------------------ */

/** The address of a DEX's page: the code as the registry spells it, in the path as it is (letters, digits, `_` and `-`). */
export const dexPath = (dex: string): string => `/hip3/dexs/${encodeURIComponent(dex)}`;

/** The DEX code an address segment says, decoded (Next hands over the segment as the browser wrote it). */
export function dexFromSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
