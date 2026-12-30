import type { SpotTokensRow } from "@/services/spot";

/** The figures of the two charts of the Tokens tab. Only types are imported, so the chart check runs it as it is. */

const DAY_MS = 86_400_000;
/** Under this many dated tokens, or with less than half of the list dated, the quarters are not drawn. */
export const VINTAGE_MIN_TOKENS = 10;
/** Under this many traded tokens with a date, the shares by age are not drawn. */
export const AGE_MIN_TRADED = 5;
/** Over this share of the volume on tokens without a date, the shares by age are not drawn. */
export const AGE_MAX_UNDATED = 0.2;

/** `traded`: volume above zero in 24 h. `quiet`: a volume of zero. `noPair`: in no pair. `unknown`: no volume figure. */
export type VintageState = "traded" | "quiet" | "noPair" | "unknown";

export function stateOf(row: Pick<SpotTokensRow, "volume24h" | "volumeReason">): VintageState {
  if (row.volume24h !== null) return row.volume24h > 0 ? "traded" : "quiet";
  return row.volumeReason === "no_pair" ? "noPair" : "unknown";
}

/** The first instant of the UTC quarter `at` is in. */
export function quarterStart(at: number): number {
  const date = new Date(at);
  return Date.UTC(date.getUTCFullYear(), Math.floor(date.getUTCMonth() / 3) * 3, 1);
}

const nextQuarter = (start: number): number => {
  const date = new Date(start);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 3, 1);
};

export interface Vintage {
  /** First instant of the quarter, UTC. */
  quarter: number;
  total: number;
  traded: number;
  quiet: number;
  noPair: number;
  unknown: number;
  /** The quarter is still running at the read. */
  partial: boolean;
}

export interface VintageFacts {
  /** Every quarter from the first deploy to the one of the read, oldest first, a quarter without a deploy included. */
  quarters: Vintage[];
  /** Tokens with a deploy date, and how many of them traded in 24 hours. */
  dated: number;
  traded: number;
  /** Listed tokens without a deploy date: in no quarter. */
  undated: number;
}

/** The listed tokens by the quarter they were deployed in, and what each does now. */
export function vintages(rows: readonly SpotTokensRow[], readAt: number): VintageFacts {
  const dated = rows.filter((row): row is SpotTokensRow & { deployedAt: number } => row.deployedAt !== null);
  const quarters: Vintage[] = [];
  if (dated.length > 0) {
    const current = quarterStart(readAt);
    const first = quarterStart(Math.min(...dated.map((row) => row.deployedAt)));
    const last = Math.max(current, quarterStart(Math.max(...dated.map((row) => row.deployedAt))));
    for (let quarter = first; quarter <= last; quarter = nextQuarter(quarter)) {
      quarters.push({ quarter, total: 0, traded: 0, quiet: 0, noPair: 0, unknown: 0, partial: quarter === current });
    }
    const byStart = new Map(quarters.map((entry) => [entry.quarter, entry]));
    for (const row of dated) {
      const entry = byStart.get(quarterStart(row.deployedAt));
      if (!entry) continue;
      entry.total += 1;
      entry[stateOf(row)] += 1;
    }
  }
  return { quarters, dated: dated.length, traded: dated.filter((row) => stateOf(row) === "traded").length, undated: rows.length - dated.length };
}

export const vintagesDrawable = (facts: VintageFacts): boolean => facts.dated >= VINTAGE_MIN_TOKENS && facts.dated >= facts.undated;

export interface AgeBounds {
  /** Days since the deploy: from `min` up to `max`, `max` left out. Null: no upper bound. */
  minDays: number;
  maxDays: number | null;
  /** The word under the bar, and the words of a tip. */
  short: string;
  long: string;
}

export const AGE_CLASSES: readonly AgeBounds[] = [
  { minDays: 0, maxDays: 30, short: "<30d", long: "Under 30 days old" },
  { minDays: 30, maxDays: 90, short: "30-90d", long: "30 to 90 days old" },
  { minDays: 90, maxDays: 365, short: "90d-1y", long: "90 days to 1 year old" },
  { minDays: 365, maxDays: 730, short: "1-2y", long: "1 to 2 years old" },
  { minDays: 730, maxDays: null, short: "2y+", long: "2 years old and more" },
];

export interface AgeClass extends AgeBounds {
  /** Tokens of this age, and those of them that traded in 24 hours. */
  tokens: number;
  traded: number;
  volume: number;
  /** Share of the 24 hour volume of every token, dated or not; null without any volume. */
  share: number | null;
  /** The token with the most volume of the class; null when none traded. */
  largest: { name: string; volume: number } | null;
}

export interface AgeFacts {
  classes: AgeClass[];
  /** The 24 hour volume of every token of the list. */
  volume: number;
  /** Of it, what is on tokens without a deploy date, and how many of those traded. */
  undatedVolume: number;
  undatedTraded: number;
  /** Traded tokens with a date: those the bars are made of. */
  traded: number;
}

/**
 * The 24 hour volume by the age of the token at the read. A token's volume is that of the pairs it is the base of, so
 * each pair is counted once and the tokens add up to the spot volume.
 */
export function ageShares(rows: readonly SpotTokensRow[], readAt: number): AgeFacts {
  const volume = rows.reduce((sum, row) => sum + (row.volume24h ?? 0), 0);
  const traded = rows.filter((row) => (row.volume24h ?? 0) > 0);
  const undated = traded.filter((row) => row.deployedAt === null);
  const classes = AGE_CLASSES.map((bounds): AgeClass => {
    const own = rows.filter((row) => {
      if (row.deployedAt === null) return false;
      // A deploy stamped after the read is under a day old, not of a negative age.
      const days = Math.max(0, readAt - row.deployedAt) / DAY_MS;
      return days >= bounds.minDays && (bounds.maxDays === null || days < bounds.maxDays);
    });
    const active = own.filter((row) => (row.volume24h ?? 0) > 0);
    const sum = active.reduce((total, row) => total + (row.volume24h ?? 0), 0);
    const top = active.reduce<SpotTokensRow | null>((best, row) => (best === null || (row.volume24h ?? 0) > (best.volume24h ?? 0) ? row : best), null);
    return { ...bounds, tokens: own.length, traded: active.length, volume: sum, share: volume > 0 ? sum / volume : null, largest: top ? { name: top.name, volume: top.volume24h ?? 0 } : null };
  });
  return { classes, volume, undatedVolume: undated.reduce((sum, row) => sum + (row.volume24h ?? 0), 0), undatedTraded: undated.length, traded: traded.length - undated.length };
}

export const agesDrawable = (facts: AgeFacts): boolean => facts.traded >= AGE_MIN_TRADED && facts.volume > 0 && facts.undatedVolume <= facts.volume * AGE_MAX_UNDATED;
