import type { Block, Hip3ShareGap, Hip3ShareMixData } from "@/services/hip3";
import { HIP3_SHARE_NOT_SERVED } from "@/services/hip3";
import { categoryLabel } from "../../perpetuals/shared/labels";
import type { StatusWords } from "./model";
import { compareIndex, lastIndex, shareOf } from "./shareMath";

export * from "./shareMath";

/** What the two share panels and their chapters show, from the answer of `/hip3/share`: the categories and the words. Pure. */

/** Why a day has no point, as a tip and a cell say it. */
export const SHARE_GAP_TEXT: Record<Hip3ShareGap, string> = {
  not_sampled: "The service did not record this day",
  markets_missing: "Too many markets are missing from the record of this day to compare it",
};

/** What a day of these panels is: said on the panel, because a rolling volume is not the volume of the calendar day. */
export const ROLLING_NOTE = "Volume: the rolling 24h, read in the last hour of each UTC day";

/* ------------------------------------------------------------------ */
/* The categories                                                      */
/* ------------------------------------------------------------------ */

/** One colour per category, the same in every window. A key without one of its own takes the faint grey. */
const CATEGORY_PAINT: Record<string, { fill: string; swatch: string }> = {
  crypto: { fill: "fill-series-5", swatch: "bg-series-5" },
  stocks: { fill: "fill-series-1", swatch: "bg-series-1" },
  indices: { fill: "fill-series-2", swatch: "bg-series-2" },
  commodities: { fill: "fill-series-3", swatch: "bg-series-3" },
  preipo: { fill: "fill-series-4", swatch: "bg-series-4" },
  fx: { fill: "fill-text-primary", swatch: "bg-text-primary" },
  rates: { fill: "fill-text-secondary", swatch: "bg-text-secondary" },
  other: { fill: "fill-border-strong", swatch: "bg-border-strong" },
};
const UNKNOWN_PAINT = { fill: "fill-text-tertiary", swatch: "bg-text-tertiary" };

/** The colour of a category, the same on every panel that draws it. */
export const categoryPaint = (key: string): { fill: string; swatch: string } => CATEGORY_PAINT[key] ?? UNKNOWN_PAINT;

export interface MixCategory {
  key: string;
  label: string;
  fill: string;
  swatch: string;
  volumeUsd: ReadonlyArray<number | null>;
  /** The share of each day, null on a day that cannot be compared. */
  share: Array<number | null>;
}

export interface MixView {
  days: readonly string[];
  /** Bottom of the stack first: the categories outside crypto by size, `other` after them, crypto on top, so the height under it is everything that is not crypto. */
  categories: MixCategory[];
  totalUsd: ReadonlyArray<number | null>;
  /** The last day that can be compared and the day it is compared with (indexes in `days`). */
  last: number | null;
  before: number | null;
}

export function mixView(data: Hip3ShareMixData): MixView {
  const rank = (key: string) => (key === "crypto" ? 2 : key === "other" ? 1 : 0);
  const categories = [...data.categories]
    .sort((a, b) => rank(a.key) - rank(b.key))
    .map((category) => ({
      key: category.key,
      label: categoryLabel(category.key),
      ...categoryPaint(category.key),
      volumeUsd: category.volumeUsd,
      share: category.volumeUsd.map((value, i) => shareOf(value, data.totalUsd[i])),
    }));
  const last = lastIndex(data.totalUsd);
  return { days: data.days, categories, totalUsd: data.totalUsd, last, before: last === null ? null : compareIndex(data.totalUsd, last) };
}

export interface MixRow {
  key: string;
  label: string;
  swatch: string;
  volumeUsd: number;
  share: number;
  shareBefore: number | null;
}

/** The categories on the last compared day, largest first, `other` last. */
export function mixRows(view: MixView): MixRow[] {
  if (view.last === null) return [];
  const at = view.last;
  return view.categories
    .map((category) => ({
      key: category.key,
      label: category.label,
      swatch: category.swatch,
      volumeUsd: category.volumeUsd[at] ?? 0,
      share: category.share[at] ?? 0,
      shareBefore: view.before === null ? null : category.share[view.before],
    }))
    .sort((a, b) => Number(a.key === "other") - Number(b.key === "other") || b.share - a.share);
}

/* ------------------------------------------------------------------ */
/* What stands in for a panel                                          */
/* ------------------------------------------------------------------ */

/** True when the back has no such route or does not send the block: nothing is drawn, not even a line. */
export const notServed = (block: Block<unknown>) => block.data === null && block.reasons.includes(HIP3_SHARE_NOT_SERVED);

/** The line that stands in for a share panel that has nothing to draw, or null when there is something to draw. */
export function shareWords(block: Block<unknown>, what: "share" | "mix"): StatusWords | null {
  if (block.data !== null) return null;
  const title = what === "share" ? "The HIP-3 share over time" : "The volume by category";
  if (block.reasons.includes("HIP3_HISTORY_NO_ROWS")) return { title: `${title} is not recorded yet`, text: "The service records every perp market each hour. The first point appears at the end of a UTC day.", retry: false };
  if (block.reasons.includes("HIP3_HISTORY_OFF")) return { title: `${title} is switched off`, text: "The service does not show its daily history at the moment.", retry: false };
  if (block.reasons.includes("CATEGORIES_NO_COPY")) return { title: `${title} is not read yet`, text: "The service has no copy of the category list yet. It is read again by itself.", retry: false };
  if (block.reasons.includes("HIP3_HISTORY_NO_COPY")) return { title: `${title} is not read yet`, text: "The service has no copy of its hourly table yet. It is read again by itself.", retry: false };
  return { title: `${title} could not be read`, text: "The daily figures did not come back.", retry: true };
}
