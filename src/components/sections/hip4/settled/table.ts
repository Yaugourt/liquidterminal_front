import { HIP4_CATEGORIES, HIP4_RESULT_DETAILS, HIP4_RESULT_KINDS, HIP4_SETTLED_SIZES, HIP4_SETTLED_SORTS, type Hip4SettledQuery, type Hip4SettledSize, type Hip4SettledSort, type Hip4SettledTable } from "@/services/hip4";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { categoryText } from "../shared/labels";
import { deployerLabel } from "../shared/DeployerName";
import { DETAIL_TEXT, directionText, KIND_TEXT } from "./labels";

/**
 * The choices of the list's filters and of its order: each with the name it is read under and, when an answer for the
 * current query is in, how many results it would keep under the other filters.
 */

export interface Choice {
  value: string;
  label: string;
}

export type FilterName = "category" | "deployer" | "result" | "detail";
type Counts = Hip4SettledTable["counts"];

export const FILTER_NAMES: ReadonlyArray<{ name: FilterName; label: string; all: string }> = [
  { name: "category", label: "Category", all: "All categories" },
  { name: "deployer", label: "Deployer", all: "All deployers" },
  { name: "result", label: "Result", all: "All results" },
  { name: "detail", label: "Detail", all: "Any detail" },
];

export const filterValueText: Readonly<Record<FilterName, (value: string) => string>> = {
  category: (value) => categoryText(value as (typeof HIP4_CATEGORIES)[number]),
  deployer: deployerLabel,
  result: (value) => KIND_TEXT[value as (typeof HIP4_RESULT_KINDS)[number]] ?? value,
  detail: (value) => DETAIL_TEXT[value as (typeof HIP4_RESULT_DETAILS)[number]] ?? value,
};

/**
 * The options of one filter. The names come from any answer (`names`), the counts only from the answer to the current
 * query (`counts`, null while it is read): a count of another selection is never written beside an option. The value
 * chosen is always an option, and "Other" is offered only when something is in it.
 */
export function filterChoices(name: FilterName, names: Counts | null, counts: Counts | null, chosen: string | null): Choice[] {
  const known = names ? Object.keys(names[name].values) : [];
  const fixed: readonly string[] = name === "category" ? HIP4_CATEGORIES : name === "result" ? HIP4_RESULT_KINDS : name === "detail" ? HIP4_RESULT_DETAILS : [];
  let values = fixed.length > 0 ? [...fixed] : [...known].sort((a, b) => (a === "protocol" ? -1 : b === "protocol" ? 1 : 0));
  values = values.filter((value) => value !== "other" || (names?.category.values.other ?? 0) > 0 || chosen === "other");
  if (chosen !== null && !values.includes(chosen)) values.push(chosen);
  const withCount = (label: string, count: number | undefined) => (counts && count !== undefined ? `${label} · ${formatCount(count)}` : label);
  const head = FILTER_NAMES.find((filter) => filter.name === name);
  return [
    { value: "", label: withCount(head?.all ?? "All", counts?.[name].all) },
    ...values.map((value) => ({ value, label: withCount(filterValueText[name](value), counts?.[name].values[value] ?? (counts ? 0 : undefined)) })),
  ];
}

export const SORT_CHOICES: ReadonlyArray<{ value: Hip4SettledSort; label: string }> = HIP4_SETTLED_SORTS.map((value) => ({
  value,
  label: value === "settled" ? "Settled" : value === "closes" ? "Closes" : "Delay",
}));

export const SIZE_CHOICES: ReadonlyArray<{ value: `${Hip4SettledSize}`; label: string }> = HIP4_SETTLED_SIZES.map((size) => ({ value: `${size}`, label: `${size}` }));

/** The words of the current selection, for the sentence of an image: `Price, by fox, result No, "eth"`. */
export function selectionText({ category, deployer, result, detail, q, sort, dir }: Hip4SettledQuery): string {
  const parts = [
    category === null ? null : `category ${filterValueText.category(category)}`,
    deployer === null ? null : `deployer ${filterValueText.deployer(deployer)}`,
    result === null ? null : `result ${filterValueText.result(result)}`,
    detail === null ? null : filterValueText.detail(detail).toLowerCase(),
    q === null ? null : `title with "${q}"`,
  ].filter((part): part is string => part !== null);
  const order = `${SORT_CHOICES.find((choice) => choice.value === sort)?.label.toLowerCase()}, ${directionText(sort, dir).toLowerCase()}`;
  return parts.length === 0 ? `sorted by ${order}` : `${parts.join(", ")}; sorted by ${order}`;
}
