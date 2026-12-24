import type { Block, Hip3Auction, Hip3ByDexRow, Hip3HaltedRow, Hip3HistoryData, Hip3HistoryRange, Hip3HistorySeries } from "@/services/hip3";
import { buildPalette, type DexPalette } from "../shared/palette";
import type { DexStack } from "../shared/DexStackedBars";

/**
 * The pure model of the HIP-3 Overview: what the panels and the Report take from the answer, with no React in it.
 * An absent figure is `null`, never 0; a real 0 (a halted DEX has no volume) is a fact and stays 0.
 */

/** The windows of the history the panel offers. 30 days is the one the overview carries; the others are read on demand. */
export const HISTORY_WINDOWS: ReadonlyArray<{ value: Exclude<Hip3HistoryRange, "all">; label: string; words: string }> = [
  { value: "7d", label: "7d", words: "7 days" },
  { value: "30d", label: "30d", words: "30 days" },
  { value: "90d", label: "90d", words: "90 days" },
];
export const DEFAULT_HISTORY_WINDOW = "30d";
export type HistoryWindow = (typeof HISTORY_WINDOWS)[number]["value"];

export const windowWords = (range: Hip3HistoryRange) => HISTORY_WINDOWS.find((window) => window.value === range)?.words ?? "all time";

/** What a history window measures: the volume of each day, or the open interest at its end. */
export type HistoryMeasure = "volume" | "oi";

/**
 * Reasons that describe the normal state of a panel, not a fault, so a foot never says Partial for them: the history
 * starts the day the service began to record (the legend says since when) and a halted DEX never had a row; the DEX
 * table does not show the fees, the settings or the full names that the missing copies would have given.
 */
export const HISTORY_ROUTINE: ReadonlySet<string> = new Set(["HIP3_HISTORY_SINCE", "HIP3_HISTORY_DEX_NO_ROWS"]);
export const DEX_ROUTINE: ReadonlySet<string> = new Set(["HIP3_METAS_NO_COPY", "CAPS_NO_COPY", "HIP3_FEES_NOT_READ", "HIP3_FEES_PERIMETER_PARTIAL"]);
export const HALTED_ROUTINE: ReadonlySet<string> = new Set(["HIP3_METAS_NO_COPY", "CAPS_NO_COPY"]);

/** A block with its routine `partial` read as `ok`. */
export function settle<T>(block: Block<T>, routine: ReadonlySet<string>): Block<T> {
  return block.status === "partial" && block.reasons.every((reason) => routine.has(reason)) ? { ...block, status: "ok" } : block;
}

/* ------------------------------------------------------------------ */
/* The history                                                         */
/* ------------------------------------------------------------------ */

/** What a history that cannot be drawn says, in a title and one line. */
export interface StatusWords {
  title: string;
  text: string;
  /** Asking again can help (the table is being prepared, or the read failed). */
  retry: boolean;
}

/**
 * The line that stands in for a history panel that has nothing to draw: the block is unavailable or has no series. The
 * reason says why; the line never says "off" without saying what it means. Null when there is a history to draw.
 */
export function historyWords(block: Block<Hip3HistoryData>): StatusWords | null {
  const data = block.data;
  if (data !== null && data.total.volumeUsd.length > 0) return null;
  const reasons = block.reasons;
  if (reasons.includes("HIP3_HISTORY_WARMING")) return { title: "History is being prepared", text: "The daily table is being read. It is ready in a few seconds.", retry: true };
  if (reasons.includes("HIP3_HISTORY_OFF")) return { title: "History is switched off", text: "The service does not keep the daily history of the DEXs, so the volume by DEX over time is not shown.", retry: false };
  if (reasons.includes("HIP3_HISTORY_NO_ROWS")) return { title: "History is not recorded yet", text: "The service records the HIP-3 volume and open interest of each DEX once a day, at the end of each UTC day. The first bars appear then.", retry: false };
  if (reasons.includes("HIP3_HISTORY_NO_COPY")) return { title: "History is not read yet", text: "The service has no copy of the daily table yet. It is read again by itself.", retry: false };
  return { title: "History could not be read", text: "The daily history of the DEXs did not come back.", retry: true };
}

/** A DEX series that has rows over the days of the window. */
const hasRows = (series: Hip3HistorySeries, measure: HistoryMeasure, days: number) => (measure === "volume" ? series.volumeUsd : series.oiUsd).length === days;

/** The grey of a stack is named "Halted DEXs" when every DEX in it is halted, "Other DEXs" otherwise. */
export function paletteFor(order: readonly string[], history: Hip3HistoryData | null): DexPalette {
  if (!history) return buildPalette(order);
  const rest = history.dexes.filter((dex) => !order.slice(0, 4).includes(dex.dex) && dex.volumeUsd.length > 0);
  return buildPalette(order, rest.length > 0 && rest.every((dex) => dex.status === "halted") ? "Halted DEXs" : "Other DEXs");
}

export interface HistoryView {
  days: string[];
  stacks: DexStack[];
  /** Index of the day in progress, whose bar is lighter. */
  running: number | null;
  /** The parts that have at least one value, for the legend. */
  legend: Array<{ key: string; label: string; swatch: string }>;
}

/** The stacked bars of a history: one part per colour of the palette, summed over the DEXs it holds. A day with no value in any of them stays null. */
export function historyView(data: Hip3HistoryData, palette: DexPalette, measure: HistoryMeasure): HistoryView {
  const days = data.days;
  const stacks: DexStack[] = [];
  const legend: HistoryView["legend"] = [];
  for (const entry of palette.entries) {
    const members = data.dexes.filter((dex) => palette.of(dex.dex).key === entry.key && hasRows(dex, measure, days.length));
    if (members.length === 0) continue;
    const values = days.map((_, index) => {
      const present = members.map((dex) => (measure === "volume" ? dex.volumeUsd : dex.oiUsd)[index]).filter((value): value is number => value !== null && value !== undefined);
      return present.length === 0 ? null : present.reduce((sum, value) => sum + value, 0);
    });
    if (values.every((value) => value === null || value === 0)) continue;
    stacks.push({ key: entry.key, fill: entry.fill, values });
    legend.push({ key: entry.key, label: entry.label, swatch: entry.swatch });
  }
  const running = data.incomplete ? days.indexOf(data.incomplete.day) : -1;
  return { days: [...days], stacks, running: running >= 0 ? running : null, legend };
}

/** The figures of a window for one measure, from the back's own (it leaves the day in progress out of them). */
export interface HistoryFigures {
  last: { day: string; value: number } | null;
  peak: { day: string; value: number } | null;
  /** Volume only. */
  totalUsd: number | null;
  dailyMeanUsd: number | null;
  daysPresent: number;
  daysInRange: number;
  last7VsPrev7: number | null;
}

export function historyFigures(data: Hip3HistoryData, measure: HistoryMeasure): HistoryFigures {
  const { volume, openInterest } = data.total.figures;
  return {
    last: measure === "volume" ? (volume.lastDay ? { day: volume.lastDay.day, value: volume.lastDay.volumeUsd } : null) : openInterest.lastDay ? { day: openInterest.lastDay.day, value: openInterest.lastDay.oiUsd } : null,
    peak: measure === "volume" ? (volume.peakDay ? { day: volume.peakDay.day, value: volume.peakDay.volumeUsd } : null) : openInterest.peakDay ? { day: openInterest.peakDay.day, value: openInterest.peakDay.oiUsd } : null,
    totalUsd: volume.totalUsd,
    dailyMeanUsd: volume.dailyMeanUsd,
    daysPresent: volume.daysPresent,
    daysInRange: volume.daysInRange,
    last7VsPrev7: volume.last7VsPrev7,
  };
}

/**
 * The first recorded day of the section, when it falls inside the window, or null when the window is whole. Taken from
 * the series itself: the hourly table is shared with Perpetuals and began earlier than its first HIP-3 row.
 */
export function recordedSince(data: Hip3HistoryData): string | null {
  const first = data.total.coverage.firstDay ?? data.coverage.tableFirstDay;
  return first !== null && data.days.length > 0 && first > data.days[0] ? first : null;
}

/* ------------------------------------------------------------------ */
/* The DEXs                                                            */
/* ------------------------------------------------------------------ */

/** The active DEXs, largest first (the back ranks them by volume). */
export function activeRows(rows: readonly Hip3ByDexRow[]): Hip3ByDexRow[] {
  return rows.filter((row) => row.status === "active").sort((a, b) => (a.volumeRank ?? Infinity) - (b.volumeRank ?? Infinity) || a.dex.localeCompare(b.dex));
}

/** The DEX's full name as a title, or its code. */
export const dexTitle = (row: { dex: string; fullName: string | null }) => (row.fullName !== null && row.fullName !== row.dex ? `${row.dex}, ${row.fullName}` : row.dex);

/** Whether any halted DEX has a date for a column (a halt date, a creation date): the column is drawn only then. */
export function haltedHas(rows: readonly Hip3HaltedRow[], field: "haltedSince" | "createdAt"): boolean {
  return rows.some((row) => row[field] !== null);
}

/** What the legend says about the halt dates when no row has one. */
export function haltedSinceNote(rows: readonly Hip3HaltedRow[]): string | null {
  if (rows.length === 0 || haltedHas(rows, "haltedSince")) return null;
  const reasons = new Set(rows.map((row) => row.haltedSinceReason));
  if (reasons.has("HIP3_EVENTS_OFF")) return "The service does not record halt dates";
  if (reasons.has("HIP3_EVENTS_NOT_STARTED") || reasons.has("HIP3_EVENTS_NO_COPY")) return "Halt dates are not recorded yet";
  return "No halt date was seen: these DEXs were halted before the service began to watch";
}

/** Why one halted DEX has no halt date, as a tooltip. */
export function haltedSinceReasonText(reason: string | null): string {
  switch (reason) {
    case "HIP3_HALTED_SINCE_NOT_SEEN":
      return "The service did not see this DEX stop: it was halted before it began to watch";
    case "HIP3_EVENTS_NOT_STARTED":
      return "The journal of changes has not started yet";
    case "HIP3_EVENTS_NO_COPY":
      return "The journal of changes is not read yet";
    case "HIP3_EVENTS_OFF":
      return "The journal of changes is switched off";
    default:
      return "The halt date is not known";
  }
}

/* ------------------------------------------------------------------ */
/* The auction                                                         */
/* ------------------------------------------------------------------ */

/** The moment the auction's figures were read: the end of the slot minus the time it said was left. */
export const auctionReadMs = (auction: Hip3Auction) => auction.slot.endsAt - auction.timeLeftAtReadS * 1000;

/** True when the price at the read is the rule of the auction and nothing else (Hyperliquid's own price agrees with it). */
export const auctionFormulaHolds = (auction: Hip3Auction) => auction.status === "open" && auction.formulaGapHype !== null && Math.abs(auction.formulaGapHype) < 0.01;

/* ------------------------------------------------------------------ */
/* Series lookups                                                      */
/* ------------------------------------------------------------------ */

/** The history series of a DEX over the window, or null when it has none. */
export const dexSeries = (data: Hip3HistoryData | null, dex: string) => data?.dexes.find((series) => series.dex === dex) ?? null;
