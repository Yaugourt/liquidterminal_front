import type {
  Hip3LeaderboardData,
  Hip3LeaderboardRow,
  LeaderboardBy,
  LeaderboardData,
  LeaderboardRow,
  LeaderboardWindow,
  PerpsPositioning,
  PositioningCoinRow,
  PositioningCoins,
  PositioningCohort,
  PositioningHours,
  PositioningMember,
  PositioningPickedBy,
  PositioningSeries,
  PositioningTotals,
} from "@/services/perps";
import { fractionOf } from "../shared/figures";

/**
 * Every figure of the Positioning tab, worked out from the blocks of `GET /perps/positioning` and the two
 * rankings and nothing else. Pure and typed, so a component only draws what is here. A figure with no input is
 * `null`, never 0.
 *
 * Whose figures these are. The cohort is a construct of ours: the first wallets of a list of the largest
 * 24 hour volumes, then the best 24 hour results, up to a cap (80), read on native perpetuals only. EVERY
 * figure of the book, the coins, the members and the history is about those wallets, never about the market or
 * about traders in general. A share "of open interest" is the cohort's long (or short) notional over the whole
 * market's open interest, a different thing from the cohort's own long share (long over long plus short).
 */

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** The windows of the history: the switch's label and the words a sentence says. */
export const HISTORY_WINDOWS: ReadonlyArray<{ value: PositioningHours; label: string; words: string }> = [
  { value: 24, label: "24h", words: "24 hours" },
  { value: 168, label: "7d", words: "7 days" },
  { value: 720, label: "30d", words: "30 days" },
];

/** The window the page opens on. */
export const DEFAULT_HOURS: PositioningHours = 168;

export const windowWords = (hours: PositioningHours) => HISTORY_WINDOWS.find((window) => window.value === hours)?.words ?? `${hours} hours`;

/** The windows of the traders' ranking. */
export const RANKING_WINDOWS: ReadonlyArray<{ value: LeaderboardWindow; label: string; words: string }> = [
  { value: "7d", label: "7d", words: "7 days" },
  { value: "30d", label: "30d", words: "30 days" },
  { value: "all", label: "All time", words: "all time" },
];

export const RANKING_BYS: ReadonlyArray<{ value: LeaderboardBy; label: string; words: string }> = [
  { value: "volume", label: "Volume", words: "volume" },
  { value: "pnl", label: "Result", words: "result" },
];

export const DEFAULT_RANKING: { window: LeaderboardWindow; by: LeaderboardBy } = { window: "7d", by: "volume" };

export const rankingWindowWords = (window: LeaderboardWindow) => RANKING_WINDOWS.find((entry) => entry.value === window)?.words ?? window;
export const rankingByWords = (by: LeaderboardBy) => RANKING_BYS.find((entry) => entry.value === by)?.words ?? by;

/** The same word as the legend of every panel that holds figures of the cohort says it. */
export const COHORT_NOT_MARKET = "Cohort only, not the market";

/** The cohort in a few words, from its own definition: "80 top traders". */
export function cohortNoun(cohort: PositioningCohort | null): string {
  return cohort ? `${cohort.size} top traders` : "top traders";
}

/** How the cohort is picked, from its definition: "the first 50 by 24h volume, then the best 24h results, up to 80 wallets". */
export function cohortRule(cohort: PositioningCohort | null): string {
  if (!cohort) return "the largest 24h volumes, then the best 24h results";
  const { cap, byVolume, nativeOnly } = cohort.definition;
  return `the first ${byVolume} by 24h volume, then the best 24h results, up to ${cap} wallets${nativeOnly ? ", leaving out a wallet with no 24h volume on the native markets" : ""}`;
}

/* ------------------------------------------------------------------ */
/* The ribbon                                                          */
/* ------------------------------------------------------------------ */

/** The cohort's book, as the ribbon and the Report say it. */
export interface BookFigures {
  longUsd: number;
  shortUsd: number;
  netUsd: number;
  grossUsd: number;
  /** Long over long plus short; null when the cohort holds nothing. */
  longShare: number | null;
  longPositions: number;
  shortPositions: number;
  markets: number;
  marketsWithHistory: number;
  top10Share: number | null;
  largest: { coin: string; grossUsd: number; share: number | null } | null;
  perWallet: number | null;
  scanned: number;
  size: number;
}

export function bookFigures(totals: PositioningTotals): BookFigures {
  return {
    longUsd: totals.longNotional,
    shortUsd: totals.shortNotional,
    netUsd: totals.netNotional,
    grossUsd: totals.grossNotional,
    longShare: totals.longShare,
    longPositions: totals.longPositions,
    shortPositions: totals.shortPositions,
    markets: totals.markets,
    marketsWithHistory: totals.marketsWithHistory,
    top10Share: totals.top10Share,
    largest: totals.top ? { coin: totals.top.coin, grossUsd: totals.top.grossNotional, share: fractionOf(totals.top.grossNotional, totals.grossNotional) } : null,
    perWallet: totals.perWallet,
    scanned: totals.tradersScanned,
    size: totals.cohortSize,
  };
}

/** The cohort's makeup, from its members and its block. */
export interface CohortFigures {
  size: number;
  /** Wallets on the volume list (picked by volume or by both), on the result list, and on both. */
  onVolumeList: number;
  onResultList: number;
  onBoth: number | null;
  /** Who entered and left between the last two stored hours; null until two neighbouring hours are stored. */
  churn: { hourMs: number; entered: number; left: number; size: number } | null;
}

export function cohortFigures(cohort: PositioningCohort, members: readonly PositioningMember[] | null): CohortFigures {
  const count = (picked: PositioningPickedBy) => (members ? members.filter((member) => member.pickedBy === picked).length : null);
  const both = cohort.onBothLists ?? count("both");
  const volumeOnly = count("volume");
  const resultOnly = count("result");
  return {
    size: cohort.size,
    onVolumeList: volumeOnly === null || both === null ? cohort.definition.byVolume : volumeOnly + both,
    onResultList: resultOnly === null || both === null ? cohort.definition.byResult : resultOnly + both,
    onBoth: both,
    churn: cohort.churn ? { hourMs: cohort.churn.hourMs, entered: cohort.churn.entered, left: cohort.churn.left, size: cohort.churn.size } : null,
  };
}

/* ------------------------------------------------------------------ */
/* The history                                                         */
/* ------------------------------------------------------------------ */

export type HistoryMetric = "share" | "net";

export const HISTORY_METRICS: ReadonlyArray<{ value: HistoryMetric; label: string }> = [
  { value: "share", label: "Long share" },
  { value: "net", label: "Net exposure" },
];

/** The long share is drawn around 50 %: a point of the chart is its share in points above or below an even book, so the dotted line of the chart is the even book. */
export const EVEN_BOOK = 50;

/** One hour of a history, with the value of the metric. */
export interface HistoryPoint {
  value: number;
  time: number;
}

export interface HistoryFigures {
  metric: HistoryMetric;
  times: readonly number[];
  /** What the line draws: share mode is the long share in points over 50, net mode the net notional in dollars. */
  values: Array<number | null>;
  shares: ReadonlyArray<number | null>;
  nets: ReadonlyArray<number | null>;
  longs: ReadonlyArray<number | null>;
  shorts: ReadonlyArray<number | null>;
  scanned: ReadonlyArray<number | null>;
  cohortSize: ReadonlyArray<number | null>;
  entered: ReadonlyArray<number | null>;
  left: ReadonlyArray<number | null>;
  first: HistoryPoint | null;
  last: HistoryPoint | null;
  highest: HistoryPoint | null;
  lowest: HistoryPoint | null;
  /** Last minus first, in the unit of the metric: a fraction of a share (0.33 is 33 points), or dollars. */
  change: number | null;
  /** Hours with a row, hours of the window; and the hours with a long share above half (share mode). */
  present: number;
  windowHours: number;
  hoursAboveHalf: number | null;
  /** In and out of the cohort over the window, when the stored hours carry the cohort; null when they do not. */
  moves: { entered: number; left: number; hours: number } | null;
}

/** The figures of the history for one measure; null when no hour has a row. */
export function historyFigures(series: PositioningSeries, metric: HistoryMetric): HistoryFigures | null {
  const source = metric === "share" ? series.longShare : series.netNotional;
  const points: HistoryPoint[] = [];
  source.forEach((value, index) => {
    if (value !== null) points.push({ value, time: series.times[index] });
  });
  if (points.length === 0) return null;
  // The first of equal hours wins, so a flat line names its earliest hour.
  const highest = points.reduce((best, point) => (point.value > best.value ? point : best));
  const lowest = points.reduce((best, point) => (point.value < best.value ? point : best));
  const first = points[0];
  const last = points[points.length - 1];
  const withCohort = series.entered.some((value) => value !== null) || series.left.some((value) => value !== null);
  const sum = (values: ReadonlyArray<number | null>) => values.reduce<number>((total, value) => total + (value ?? 0), 0);
  return {
    metric,
    times: series.times,
    values: source.map((value) => (value === null ? null : metric === "share" ? value * 100 - EVEN_BOOK : value)),
    shares: series.longShare,
    nets: series.netNotional,
    longs: series.longNotional,
    shorts: series.shortNotional,
    scanned: series.tradersScanned,
    cohortSize: series.cohortSize,
    entered: series.entered,
    left: series.left,
    first,
    last,
    highest,
    lowest,
    change: last.value - first.value,
    present: points.length,
    windowHours: series.times.length,
    hoursAboveHalf: metric === "share" ? points.filter((point) => point.value > 0.5).length : null,
    moves: withCohort ? { entered: sum(series.entered), left: sum(series.left), hours: series.entered.filter((value) => value !== null).length } : null,
  };
}

/** The hours of the window with a long share, whichever the measure: what the legend says the line is made of. */
export const hoursWithShare = (series: PositioningSeries) => series.longShare.filter((value) => value !== null).length;

/**
 * The marks of the time axis of a history: every 6 hours for 24 hours, a UTC midnight every day for 7 days and
 * every 5 days for 30 days, so the axis never holds more than about 7 marks.
 */
export function historyMarks(times: readonly number[], hours: PositioningHours): Array<{ index: number; time: number; clock: boolean }> {
  if (hours === 24) return times.flatMap((time, index) => (new Date(time).getUTCHours() % 6 === 0 ? [{ index, time, clock: true }] : []));
  const step = hours === 168 ? 1 : 5;
  const midnights = times.flatMap((time, index) => (new Date(time).getUTCHours() === 0 ? [{ index, time, clock: false }] : []));
  // Counted from the last midnight so the newest mark is always on the axis.
  return midnights.filter((_, order) => (midnights.length - 1 - order) % step === 0);
}

/* ------------------------------------------------------------------ */
/* The coins                                                           */
/* ------------------------------------------------------------------ */

export type SideFilter = "all" | "long" | "short";

export const SIDE_FILTERS: ReadonlyArray<{ value: SideFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "long", label: "Net long" },
  { value: "short", label: "Net short" },
];

/** A coin of the table with the figures the screen derives from it. */
export interface CoinFacts extends PositioningCoinRow {
  /** Share of the whole cohort's exposure that sits in this coin. */
  shareOfBook: number | null;
}

/** The net side of a coin: its long minus its short; 0 is neither. */
export const netSide = (netUsd: number): "long" | "short" | "flat" => (netUsd > 0 ? "long" : netUsd < 0 ? "short" : "flat");

export function coinFacts(coins: PositioningCoins): CoinFacts[] {
  const gross = coins.rows.reduce((sum, row) => sum + row.grossNotional, 0);
  return coins.rows.map((row) => ({ ...row, shareOfBook: fractionOf(row.grossNotional, gross) }));
}

/** The coins a side filter and a search keep: the search matches the coin's name, whatever the case. */
export function filterCoins<T extends PositioningCoinRow>(rows: readonly T[], side: SideFilter, query: string): T[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => (side === "all" || netSide(row.netNotional) === side) && (needle === "" || row.coin.toLowerCase().includes(needle)));
}

export interface CoinSummary {
  /** Coins the cohort holds. */
  coins: number;
  netLong: number;
  netShort: number;
  /** Coins held by a single wallet. */
  oneTrader: number;
  /** The ten largest coins' part of the cohort's exposure. */
  top10Share: number | null;
  largest: CoinFacts | null;
  withHistory: number;
}

export function coinSummary(rows: readonly CoinFacts[]): CoinSummary {
  const bySize = [...rows].sort((a, b) => b.grossNotional - a.grossNotional);
  return {
    coins: rows.length,
    netLong: rows.filter((row) => row.netNotional > 0).length,
    netShort: rows.filter((row) => row.netNotional < 0).length,
    oneTrader: rows.filter((row) => row.traderCount === 1).length,
    top10Share: rows.length === 0 ? null : bySize.slice(0, 10).reduce((sum, row) => sum + (row.shareOfBook ?? 0), 0),
    largest: bySize[0] ?? null,
    withHistory: rows.filter((row) => row.hasHistory).length,
  };
}

/** Coins on each side of the lean list. */
export const LEAN_SIDE = 6;

/** The coins the cohort leans on most: the six most net long and the six most net short, the largest net first whichever side it is on. */
export function leanRows(rows: readonly CoinFacts[]): CoinFacts[] {
  const long = rows.filter((row) => row.netNotional > 0).sort((a, b) => b.netNotional - a.netNotional || a.coin.localeCompare(b.coin));
  const short = rows.filter((row) => row.netNotional < 0).sort((a, b) => a.netNotional - b.netNotional || a.coin.localeCompare(b.coin));
  // Largest net first, so an image that keeps the first rows keeps the strongest of each side.
  return [...long.slice(0, LEAN_SIDE), ...short.slice(0, LEAN_SIDE)].sort((a, b) => Math.abs(b.netNotional) - Math.abs(a.netNotional) || a.coin.localeCompare(b.coin));
}

/** Rows the markets table shows before "Show all". */
export const COINS_PAGE_SIZE = 20;

/** The age of the market snapshot behind the shares of open interest, against the book's own read. */
export function oiLagMs(coins: PositioningCoins, bookReadAt: number | null): number | null {
  return coins.oiReadAt === null || bookReadAt === null ? null : bookReadAt - coins.oiReadAt;
}

/* ------------------------------------------------------------------ */
/* The members                                                         */
/* ------------------------------------------------------------------ */

export type PickFilter = "all" | PositioningPickedBy;

export const PICK_FILTERS: ReadonlyArray<{ value: PickFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "volume", label: "Volume" },
  { value: "result", label: "Result" },
  { value: "both", label: "Both" },
];

export const pickedByWords = (picked: PositioningPickedBy) => (picked === "volume" ? "Volume" : picked === "result" ? "Result" : "Both");

export const filterMembers = (rows: readonly PositioningMember[], pick: PickFilter) => (pick === "all" ? [...rows] : rows.filter((member) => member.pickedBy === pick));

export interface MemberFigures {
  count: number;
  volumeUsd: number | null;
  pnlUsd: number | null;
  /** Wallets with a 24 h volume / result in the list. */
  withVolume: number;
  withPnl: number;
}

const sumOrNull = (values: ReadonlyArray<number | null>): number | null => {
  const present = values.filter((value): value is number => value !== null);
  return present.length === 0 ? null : present.reduce((sum, value) => sum + value, 0);
};

export function memberFigures(rows: readonly PositioningMember[]): MemberFigures {
  return {
    count: rows.length,
    volumeUsd: sumOrNull(rows.map((row) => row.volume24hUsd)),
    pnlUsd: sumOrNull(rows.map((row) => row.pnl24hUsd)),
    withVolume: rows.filter((row) => row.volume24hUsd !== null).length,
    withPnl: rows.filter((row) => row.pnl24hUsd !== null).length,
  };
}

/* ------------------------------------------------------------------ */
/* The rankings                                                        */
/* ------------------------------------------------------------------ */

/** Rows the ranking tables show before "Show all". */
export const RANKING_PAGE_SIZE = 25;

export interface RankingFigures {
  /** Addresses ranked in all (the provider's count), and the rows read. */
  total: number | null;
  rows: number;
  volumeUsd: number;
  /** Net result of the rows read (realized minus fees). */
  netPnlUsd: number;
  inCohort: number;
  /** Rows whose cohort mark is known. */
  knownCohort: number;
}

export function rankingFigures(data: LeaderboardData): RankingFigures {
  return {
    total: data.total,
    rows: data.rows.length,
    volumeUsd: data.rows.reduce((sum, row) => sum + row.volumeUsd, 0),
    netPnlUsd: data.rows.reduce((sum, row) => sum + row.netPnlUsd, 0),
    inCohort: data.rows.filter((row) => row.inCohort === true).length,
    knownCohort: data.rows.filter((row) => row.inCohort !== null).length,
  };
}

export interface Hip3Figures {
  rows: number;
  volumeUsd: number;
  realizedPnlUsd: number;
  inCohort: number;
  knownCohort: number;
}

export function hip3Figures(data: Hip3LeaderboardData): Hip3Figures {
  return {
    rows: data.rows.length,
    volumeUsd: data.rows.reduce((sum, row) => sum + row.volumeUsd, 0),
    realizedPnlUsd: data.rows.reduce((sum, row) => sum + row.realizedPnlUsd, 0),
    inCohort: data.rows.filter((row) => row.inCohort === true).length,
    knownCohort: data.rows.filter((row) => row.inCohort !== null).length,
  };
}

export type { Hip3LeaderboardRow, LeaderboardRow };

/* ------------------------------------------------------------------ */
/* Reasons a block can be empty for                                    */
/* ------------------------------------------------------------------ */

/** The hourly table has no stored hour yet: a new read changes nothing until it has one. */
export const historyIsWarming = (reasons: readonly string[]) => reasons.includes("POSITIONING_HISTORY_WARMING");

/** The coin is a HIP-3 market: the cohort is read on native perpetuals only. */
export const coinNotCovered = (reasons: readonly string[]) => reasons.includes("POSITIONING_COIN_NOT_COVERED");

/* ------------------------------------------------------------------ */
/* Read time                                                           */
/* ------------------------------------------------------------------ */

/** The read time of the oldest block of the answer that has one: how old the page is. */
export function oldestRead(answer: PerpsPositioning): number | null {
  const times = [answer.totals, answer.coins, answer.cohort, answer.members, answer.history].flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
  return times.length === 0 ? null : Math.min(...times);
}

/** The newest read of the page's blocks, for the top bar's "updated": each panel shows its own read time and says when it is stale. */
export function newestRead(answer: PerpsPositioning): number | null {
  const times = [answer.totals, answer.coins, answer.cohort, answer.members, answer.history].flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
  return times.length === 0 ? null : Math.max(...times);
}
