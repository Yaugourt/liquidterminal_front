import type { Hip4Ladder, Hip4ScheduleDay } from "@/services/hip4";
import { ladderAssets } from "./odds";

/**
 * What the charts of the Markets tab take from the answer, with no React and no HTTP in it. A figure that was not read is
 * `null`, never 0.
 */

/* ------------------------------------------------------------------ */
/* Collateral by closing day                                           */
/* ------------------------------------------------------------------ */

export interface CollateralDay {
  at: number;
  /** USDC locked in the markets of the day that have a figure; null when the day has markets and none has one. */
  usdc: number | null;
  /** Live markets that close on the day, and those of them that have a figure. */
  markets: number;
  known: number;
}

/** The days with their collateral; null when the answer has no such field (a back from before it): no panel then. */
export function collateralDays(days: readonly Hip4ScheduleDay[]): CollateralDay[] | null {
  if (!days.some((day) => day.collateralUsdc !== undefined)) return null;
  return days.map((day) => {
    const unknown = day.collateralUsdc === undefined ? day.total : Math.min(day.total, day.collateralUnknown ?? 0);
    const known = day.total - unknown;
    // A day with markets and no figure among them is not a 0.
    const usdc = day.total > 0 && known === 0 ? null : (day.collateralUsdc ?? null);
    return { at: day.at, usdc, markets: day.total, known };
  });
}

export const isPartDay = (day: CollateralDay): boolean => day.usdc !== null && day.known < day.markets;

export interface CollateralFacts {
  /** Sum of the days that have a figure; null when none has. */
  total: number | null;
  /** The first of the days with the most; null when no day holds any. */
  largest: CollateralDay | null;
  markets: number;
  known: number;
}

export function collateralFacts(days: readonly CollateralDay[]): CollateralFacts {
  const read = days.filter((day) => day.usdc !== null);
  const known = days.reduce((sum, day) => sum + day.known, 0);
  const markets = days.reduce((sum, day) => sum + day.markets, 0);
  return {
    // A day with no market is a real 0, but days of 0 beside days that are all unread do not make a total.
    total: read.length === 0 || (known === 0 && markets > 0) ? null : read.reduce((sum, day) => sum + (day.usdc ?? 0), 0),
    largest: read.reduce<CollateralDay | null>((best, day) => ((day.usdc ?? 0) > (best?.usdc ?? 0) ? day : best), null),
    markets,
    known,
  };
}

/* ------------------------------------------------------------------ */
/* Contracts by strike                                                 */
/* ------------------------------------------------------------------ */

export interface StrikeFacts {
  /** Contracts in 24 h over the strikes that have a figure; null when none has. */
  total: number | null;
  /** Strikes with at least one contract, and strikes whose contracts are not read. */
  traded: number;
  unread: number;
  /** The first of the strikes with the most, with its share of the ladder; null when nothing traded. */
  top: { strike: number; contracts: number; share: number } | null;
}

export function strikeFacts({ points }: Pick<Hip4Ladder, "points">): StrikeFacts {
  const read = points.flatMap((point) => (point.contracts24h === null ? [] : [{ strike: point.strike, contracts: point.contracts24h }]));
  const total = read.length === 0 ? null : read.reduce((sum, point) => sum + point.contracts, 0);
  const best = read.reduce<(typeof read)[number] | null>((top, point) => (point.contracts > (top?.contracts ?? 0) ? point : top), null);
  return {
    total,
    traded: read.filter((point) => point.contracts > 0).length,
    unread: points.length - read.length,
    top: best && total ? { ...best, share: best.contracts / total } : null,
  };
}

/* ------------------------------------------------------------------ */
/* Every ladder                                                        */
/* ------------------------------------------------------------------ */

/** The ladders side by side: by asset in the order of the menu, then the next to close, so one asset's ladders are neighbours. */
export function orderedLadders(ladders: readonly Hip4Ladder[]): Hip4Ladder[] {
  const assets = ladderAssets(ladders);
  return [...ladders].sort((a, b) => assets.indexOf(a.asset) - assets.indexOf(b.asset) || a.closesAt - b.closesAt || a.deployer.localeCompare(b.deployer));
}
