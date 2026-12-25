import { formatCount } from "@/lib/formatters/numberFormatting";
import { HIP4_CATEGORIES, HIP4_MARKET_SIZES, HIP4_MARKET_SORTS, HIP4_MARKET_STATUSES, HIP4_PROTOCOL, type Hip4MarketSize, type Hip4MarketSort, type Hip4MarketsQuery, type Hip4MarketsTable } from "@/services/hip4";
import { deployerLabel } from "../shared/DeployerName";
import { categoryText } from "../shared/labels";
import { directionText, SORT_TEXT, STATUS_TEXT } from "./labels";

/**
 * The choices of the list's filters and of its order: each with the name it is read under and, when an answer for the
 * current query is in, how many markets it would list under the other filters.
 */

export interface Choice {
  value: string;
  label: string;
}

export type FilterName = "category" | "deployer" | "status";
type Counts = Hip4MarketsTable["counts"];

export const FILTER_NAMES: ReadonlyArray<{ name: FilterName; label: string; all: string }> = [
  { name: "category", label: "Category", all: "All categories" },
  { name: "deployer", label: "Deployer", all: "All deployers" },
  { name: "status", label: "State", all: "All states" },
];

export const filterValueText: Readonly<Record<FilterName, (value: string) => string>> = {
  category: (value) => categoryText(value as (typeof HIP4_CATEGORIES)[number]),
  deployer: deployerLabel,
  status: (value) => STATUS_TEXT[value as (typeof HIP4_MARKET_STATUSES)[number]] ?? value,
};

/** The values of one filter: the fixed ones, or the deployers the answer lists (the registry, then the protocol). */
function valuesOf(name: FilterName, names: Counts | null, chosen: string | null): string[] {
  let values: string[];
  if (name === "category") values = HIP4_CATEGORIES.filter((value) => value !== "other" || (names?.category.values.other ?? 0) > 0 || chosen === "other");
  else if (name === "status") values = [...HIP4_MARKET_STATUSES];
  else values = Object.keys(names?.deployer.values ?? {}).sort((a, b) => Number(a === HIP4_PROTOCOL) - Number(b === HIP4_PROTOCOL));
  return chosen !== null && !values.includes(chosen) ? [...values, chosen] : values;
}

/**
 * The options of one filter. The names come from any answer (`names`), the counts only from the answer to the current
 * query (`counts`, null while it is read): a count of another selection is never written beside an option.
 */
export function filterChoices(name: FilterName, names: Counts | null, counts: Counts | null, chosen: string | null): Choice[] {
  const withCount = (label: string, count: number | undefined) => (counts && count !== undefined ? `${label} · ${formatCount(count)}` : label);
  const head = FILTER_NAMES.find((filter) => filter.name === name);
  return [
    { value: "", label: withCount(head?.all ?? "All", counts?.[name].all) },
    ...valuesOf(name, names, chosen).map((value) => ({ value, label: withCount(filterValueText[name](value), counts ? (counts[name].values[value] ?? 0) : undefined) })),
  ];
}

export const SORT_CHOICES: ReadonlyArray<{ value: Hip4MarketSort; label: string }> = HIP4_MARKET_SORTS.map((value) => ({ value, label: SORT_TEXT[value] }));

export const SIZE_CHOICES: ReadonlyArray<{ value: `${Hip4MarketSize}`; label: string }> = HIP4_MARKET_SIZES.map((size) => ({ value: `${size}`, label: `${size}` }));

/** The words of the current selection, for the sentence of an image: `category Sports; sorted by contracts, most first`. */
export function selectionText({ category, deployer, status, q, sort, dir }: Hip4MarketsQuery): string {
  const parts = [
    category === null ? null : `category ${filterValueText.category(category)}`,
    deployer === null ? null : `deployer ${filterValueText.deployer(deployer)}`,
    status === null ? null : filterValueText.status(status).toLowerCase(),
    q === null ? null : `title with "${q}"`,
  ].filter((part): part is string => part !== null);
  const order = `${SORT_TEXT[sort].toLowerCase()}, ${directionText(sort, dir).toLowerCase()}`;
  return parts.length === 0 ? `sorted by ${order}` : `${parts.join(", ")}; sorted by ${order}`;
}
