import type { Hip3HistoryData, Hip3ShareGap, Hip3ShareMixData } from "@/services/hip3";
import type { DexStack } from "../shared/DexStackedBars";
import type { DexPalette } from "../shared/palette";
import { medianOf, turnoverOf } from "../shared/turnover";
import { compareIndex, lastIndex, shareOf } from "./shareMath";

/**
 * The pure model of the two charts the Overview draws beside its history: the turnover of HIP-3 as a whole, and the days
 * of the DEXs once the largest is taken out. Both read the daily history of the overview. An unknown figure is `null`.
 */

export interface DayValue {
  day: string;
  value: number;
}

export interface WholeTurnover {
  /** The full UTC days, from the first one with a turnover: the day in progress is left out. */
  days: string[];
  values: Array<number | null>;
  volumeUsd: Array<number | null>;
  oiUsd: Array<number | null>;
  markets: Array<number | null>;
  points: number;
  /** Days of `days` with no turnover. */
  missing: number;
  last: DayValue | null;
  median: number | null;
  high: DayValue | null;
}

export function wholeTurnover(data: Hip3HistoryData): WholeTurnover {
  const running = data.incomplete?.day;
  const full = data.days.flatMap((day, index) => (day === running ? [] : [index]));
  const ratio = (index: number) => turnoverOf(data.total.volumeUsd[index], data.total.oiUsd[index]);
  const first = full.findIndex((index) => ratio(index) !== null);
  const kept = first < 0 ? [] : full.slice(first);
  const days = kept.map((index) => data.days[index]);
  const values = kept.map(ratio);
  const present: DayValue[] = values.flatMap((value, at) => (value === null ? [] : [{ day: days[at], value }]));
  return {
    days,
    values,
    volumeUsd: kept.map((index) => data.total.volumeUsd[index] ?? null),
    oiUsd: kept.map((index) => data.total.oiUsd[index] ?? null),
    markets: kept.map((index) => data.total.markets[index] ?? null),
    points: present.length,
    missing: values.length - present.length,
    last: present.at(-1) ?? null,
    median: medianOf(present.map((entry) => entry.value)),
    high: present.reduce<DayValue | null>((best, entry) => (best === null || entry.value > best.value ? entry : best), null),
  };
}

export interface AfterLargest {
  /** The DEX left out, and its part of the volume of the full days. */
  leader: { dex: string; share: number };
  days: string[];
  stacks: DexStack[];
  legend: Array<{ key: string; label: string; swatch: string }>;
  /** Index of the day in progress, whose bar is lighter. */
  running: number | null;
  /** Full days the figures sum. */
  fullDays: number;
  /** Full days with a value for one of the other DEXs. */
  points: number;
  /** The volume of the other DEXs over the full days. */
  totalUsd: number;
  /** The largest of the others and its part of them. */
  top: { dex: string; share: number };
  last: DayValue | null;
  missingDays: number;
}

/** Under this part of the volume the first DEX does not crush the others, and the stacked history already shows them. */
export const DOMINANT_SHARE = 0.5;

/** Null when no DEX holds half of the volume of the full days, or when no other DEX traded. */
export function afterLargest(data: Hip3HistoryData, palette: DexPalette): AfterLargest | null {
  const running = data.incomplete?.day;
  const full = data.days.flatMap((day, index) => (day === running ? [] : [index]));
  const rowed = data.dexes.filter((series) => series.volumeUsd.length === data.days.length);
  const sums = rowed.map((series) => ({ series, total: full.reduce((sum, index) => sum + (series.volumeUsd[index] ?? 0), 0) })).sort((a, b) => b.total - a.total || a.series.dex.localeCompare(b.series.dex));
  const all = sums.reduce((sum, entry) => sum + entry.total, 0);
  const leader = sums[0];
  if (!leader || all <= 0 || leader.total / all < DOMINANT_SHARE) return null;
  const others = sums.slice(1);
  const totalUsd = others.reduce((sum, entry) => sum + entry.total, 0);
  if (totalUsd <= 0) return null;

  const sumAt = (members: typeof rowed, index: number) => {
    const present = members.map((series) => series.volumeUsd[index]).filter((value): value is number => value !== null && value !== undefined);
    return present.length === 0 ? null : present.reduce((sum, value) => sum + value, 0);
  };
  const rest = others.map((entry) => entry.series);
  // From the first day any DEX has a row: before it the table had nothing, which is not a day missing.
  const first = data.days.findIndex((_, index) => sumAt(rowed, index) !== null);
  const indexes = data.days.map((_, index) => index).slice(Math.max(0, first));
  const days = indexes.map((index) => data.days[index]);
  const stacks: DexStack[] = [];
  const legend: AfterLargest["legend"] = [];
  for (const entry of palette.entries) {
    const members = rest.filter((series) => palette.of(series.dex).key === entry.key);
    const values = indexes.map((index) => sumAt(members, index));
    if (values.every((value) => value === null || value === 0)) continue;
    stacks.push({ key: entry.key, fill: entry.fill, values });
    legend.push({ key: entry.key, label: entry.label, swatch: entry.swatch });
  }
  const daily = full.filter((index) => index >= first).map((index) => ({ day: data.days[index], value: sumAt(rest, index) }));
  const present = daily.filter((entry): entry is DayValue => entry.value !== null);
  const at = running === undefined ? -1 : days.indexOf(running);
  return {
    leader: { dex: leader.series.dex, share: leader.total / all },
    days,
    stacks,
    legend,
    running: at >= 0 ? at : null,
    fullDays: daily.length,
    points: present.length,
    totalUsd,
    top: { dex: others[0].series.dex, share: others[0].total / totalUsd },
    last: present.at(-1) ?? null,
    missingDays: data.coverage.missingDays,
  };
}

/* ------------------------------------------------------------------ */
/* Open interest by category                                           */
/* ------------------------------------------------------------------ */

export interface OiCategory {
  key: string;
  oiUsd: ReadonlyArray<number | null>;
  /** The share of each day, null on a day that cannot be compared. */
  share: Array<number | null>;
}

export interface OiMix {
  days: readonly string[];
  /** Bottom of the stack first, in the order of the volume by category: outside crypto, then `other`, crypto on top. */
  categories: OiCategory[];
  totalUsd: ReadonlyArray<number | null>;
  gap: ReadonlyArray<Hip3ShareGap | null>;
  /** The last day that can be compared and the day it is compared with (indexes in `days`). */
  last: number | null;
  before: number | null;
}

/** The open interest of each day by category. Null when the back does not send it. */
export function oiMix(data: Hip3ShareMixData): OiMix | null {
  const { openInterest } = data;
  if (!openInterest) return null;
  const rank = (key: string) => (key === "crypto" ? 2 : key === "other" ? 1 : 0);
  const categories = [...data.categories]
    .sort((a, b) => rank(a.key) - rank(b.key))
    .flatMap((category) => (category.oiUsd ? [{ key: category.key, oiUsd: category.oiUsd, share: category.oiUsd.map((value, i) => shareOf(value, openInterest.totalUsd[i])) }] : []));
  if (categories.length === 0) return null;
  const last = lastIndex(openInterest.totalUsd);
  return { days: data.days, categories, totalUsd: openInterest.totalUsd, gap: openInterest.gap, last, before: last === null ? null : compareIndex(openInterest.totalUsd, last) };
}
