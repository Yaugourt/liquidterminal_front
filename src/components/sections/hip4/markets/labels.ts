import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Category, Hip4MarketSort, Hip4MarketStatus } from "@/services/hip4";

/** The words of the Markets tab: states, sorts, categories and the reasons of its dashes. */

export const STATUS_TEXT: Readonly<Record<Hip4MarketStatus, string>> = { live: "Live", awaiting: "Awaiting settlement" };

export const SORT_TEXT: Readonly<Record<Hip4MarketSort, string>> = { contracts: "Contracts", collateral: "Collateral", closes: "Closes", title: "Title" };

/** What the two directions of a sort are called, by what is sorted. */
export function directionText(sort: Hip4MarketSort, dir: "asc" | "desc"): string {
  if (sort === "closes") return dir === "asc" ? "Soonest first" : "Latest first";
  if (sort === "title") return dir === "asc" ? "A to Z" : "Z to A";
  return dir === "desc" ? "Most first" : "Least first";
}

/** The colour of each category, the same on the schedule's bars and its legend. */
export const CATEGORY_CLASS: Readonly<Record<Hip4Category, { fill: string; swatch: string }>> = {
  sports: { fill: "fill-series-1", swatch: "bg-series-1" },
  price: { fill: "fill-series-2", swatch: "bg-series-2" },
  recurring: { fill: "fill-series-3", swatch: "bg-series-3" },
  economy: { fill: "fill-series-4", swatch: "bg-series-4" },
  other: { fill: "fill-series-5", swatch: "bg-series-5" },
};

/** The order the bars stack in and the legend reads in, the bottom one first. */
export const CATEGORY_ORDER: readonly Hip4Category[] = ["sports", "price", "recurring", "economy", "other"];

/** `12 markets`, `1 market`. */
export const marketsText = (count: number): string => `${formatCount(count)} ${count === 1 ? "market" : "markets"}`;

export const WHY = {
  afterClose: { reason: "The closing time has passed and the result is not in: a price after the closing time is not shown", words: "after closing" },
  contracts: { reason: "The contracts are not read: the 24 hour volumes are missing", words: "not read" },
  collateral: { reason: "The collateral is not read: the tokens in circulation are missing", words: "not read" },
} as const;
