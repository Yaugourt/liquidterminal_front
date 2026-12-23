import { SPOT_OVERVIEW_BLOCK_SCHEMAS, type Block, type SpotAuction, type SpotBridged, type SpotDayPoint, type SpotDays, type SpotDeployRow, type SpotOverview, type SpotQuoteRow, type SpotTokenRow } from "@/services/spot";

/** The blocks of the answer, by name. */
const BLOCKS = Object.keys(SPOT_OVERVIEW_BLOCK_SCHEMAS) as Array<keyof typeof SPOT_OVERVIEW_BLOCK_SCHEMAS>;

const readTimes = (data: SpotOverview): number[] => BLOCKS.flatMap((name) => (data[name] as Block<unknown>).readAt ?? []);

/** The most recent read of the page: the top bar's "updated". Null when no block was read. */
export const newestReadAt = (data: SpotOverview): number | null => {
  const times = readTimes(data);
  return times.length > 0 ? Math.max(...times) : null;
};

/** The oldest read of the page: what the Report is dated by. Null when no block was read. */
export const oldestReadAt = (data: SpotOverview): number | null => {
  const times = readTimes(data);
  return times.length > 0 ? Math.min(...times) : null;
};

export type DayRange = "7d" | "30d";
export const DAY_RANGES: ReadonlyArray<{ value: DayRange; label: string; days: number }> = [
  { value: "7d", label: "7d", days: 7 },
  { value: "30d", label: "30d", days: 30 },
];

export const dayTotal = (point: SpotDayPoint): number => point.hypeUsdc + point.others;
const sum = (points: readonly SpotDayPoint[], value: (point: SpotDayPoint) => number): number => points.reduce((total, point) => total + value(point), 0);

export interface DayFacts {
  points: SpotDayPoint[];
  /** False when some pairs have no candle yet: the figures are those of the pairs held, and no total is given. */
  complete: boolean;
  /** The volume of the window over every pair; null unless every pair is held. */
  total: number | null;
  last: SpotDayPoint | null;
  /** HYPE/USDC over the pairs held, over the window; null without volume. */
  hypeShare: number | null;
  /** The last 7 days against the 7 before, over the same pairs; null without 14 days or a volume to compare with. */
  weekChange: number | null;
}

/** The figures of the volume by day over a window of `days` days, from the newest one back. */
export function dayFacts(data: SpotDays, days: number): DayFacts {
  const points = data.points.slice(-days);
  const complete = data.pairsRead === data.pairsTotal;
  const volume = sum(points, dayTotal);
  const week = data.points.slice(-7);
  const before = data.points.slice(-14, -7);
  const beforeVolume = sum(before, dayTotal);
  return {
    points,
    complete,
    total: complete && points.length > 0 ? volume : null,
    last: points[points.length - 1] ?? null,
    hypeShare: volume > 0 ? sum(points, (point) => point.hypeUsdc) / volume : null,
    weekChange: before.length === 7 && beforeVolume > 0 ? sum(week, dayTotal) / beforeVolume - 1 : null,
  };
}

/** True when the days can be drawn: at least one day of at least one pair. */
export const daysDrawable = (data: SpotDays): boolean => data.pairsRead > 0 && data.points.length > 0;

/**
 * The market cap column is drawn while at least half of the rows have a verified cap; under that it is folded and one
 * line under the table says why, token by token.
 */
export const capColumnShown = (rows: readonly SpotTokenRow[]): boolean => rows.length > 0 && rows.filter((row) => row.marketCap.usd !== null).length * 2 >= rows.length;

/** The volume of every quote asset after the first, the largest one. */
export const quoteTotals = (rows: readonly SpotQuoteRow[]) => ({ others: rows.slice(1).reduce((total, row) => total + row.volume24h, 0) });

/** The most recently deployed token whose time is read; null when none is. */
export const lastDeploy = (rows: readonly SpotDeployRow[]): SpotDeployRow | null =>
  rows.reduce<SpotDeployRow | null>((latest, row) => (row.deployedAt !== null && (latest === null || row.deployedAt > (latest.deployedAt as number)) ? row : latest), null);

/** What the slot of the auction says about its price: sold, at the floor, still falling, or not read. */
export function auctionPrice(auction: SpotAuction): { state: "sold" | "floor" | "falling" | "unread"; value: number | null; label: string; sub: string; claim: string } {
  if (auction.soldHype !== null) return { state: "sold", value: auction.soldHype, label: "Sold for", sub: "slot taken", claim: "The slot of the spot deploy auction was sold for" };
  if (auction.priceHype === null) return { state: "unread", value: null, label: "Price at the read", sub: "not read", claim: "" };
  const atFloor = auction.priceHype <= auction.floorHype;
  return { state: atFloor ? "floor" : "falling", value: auction.priceHype, label: "Price at the read", sub: atFloor ? "at the floor" : "falling", claim: "The spot deploy auction asked, at the read," };
}

/** The length of a slot in hours, one decimal only when it has one. */
export const slotHours = (auction: SpotAuction): number => Math.round((auction.endAt - auction.startAt) / 360_000) / 10;

/**
 * How far the bridged figures can be trusted: `whole` when every deployer is read, `floor` while some are not, `unread`
 * while none that is read is a bridge (a 0 would then say something nobody checked).
 */
export const bridgedState = (data: SpotBridged): "whole" | "floor" | "unread" => (data.deployerUnread === 0 ? "whole" : data.tokens === 0 ? "unread" : "floor");
