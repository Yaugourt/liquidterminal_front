import type { RevenueBlock, RevenueDay } from "@/services/perps";

/**
 * What the chart added to the Overview draws: the spot part of the fees of each UTC day. The days are full ones (the
 * block ends at the day before the running one). Pure: no HTTP layer, so `scripts/charts/perpetuals-overview.check.mjs`
 * runs it on the recorded answers.
 */

const DAY_MS = 86_400_000;

/** The fewest days with a share that make a line. */
export const MIN_SHARE_DAYS = 5;

export interface SpotShareDay {
  day: string;
  /** Spot fees over all fees, 0 to 1; null for a day with no reading or no spot figure. */
  share: number | null;
  reading: RevenueDay | null;
}

export interface SpotShare {
  days: SpotShareDay[];
  present: number;
  first: (SpotShareDay & { share: number }) | null;
  last: (SpotShareDay & { share: number }) | null;
  highest: (SpotShareDay & { share: number }) | null;
  lowest: (SpotShareDay & { share: number }) | null;
  /** Last minus first, a fraction (0.01 is one point). */
  change: number | null;
  /** Days with a share whose sample was read more than 10 minutes away from 00:00 UTC. */
  nearest: number;
}

export function spotShare(block: Pick<RevenueBlock, "daily" | "coverage">): SpotShare {
  const byDay = new Map(block.daily.map((reading) => [reading.day, reading]));
  const from = Date.parse(`${block.coverage.from}T00:00:00Z`);
  const to = Date.parse(`${block.coverage.to}T00:00:00Z`);
  const days: SpotShareDay[] = [];
  for (let at = from; at <= to; at += DAY_MS) {
    const day = new Date(at).toISOString().slice(0, 10);
    const reading = byDay.get(day) ?? null;
    days.push({ day, reading, share: reading === null || reading.spot === null || reading.fees <= 0 ? null : reading.spot / reading.fees });
  }
  const held = days.filter((entry): entry is SpotShareDay & { share: number } => entry.share !== null);
  const first = held[0] ?? null;
  const last = held[held.length - 1] ?? null;
  return {
    days,
    present: held.length,
    first,
    last,
    highest: held.length ? held.reduce((best, entry) => (entry.share > best.share ? entry : best)) : null,
    lowest: held.length ? held.reduce((best, entry) => (entry.share < best.share ? entry : best)) : null,
    change: first && last && first !== last ? last.share - first.share : null,
    nearest: held.filter((entry) => entry.reading?.quality === "nearest").length,
  };
}
